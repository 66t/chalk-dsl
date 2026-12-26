#!/usr/bin/env node
/* CHALK v1.0 CLI — validate / run / terminal / prove / impact / save / load / migrate / replay. */
'use strict';
const fs = require('fs');
const { parseSystem, parseContent } = require('./chalk/parser');
const { analyzeSystem } = require('./chalk/analyzer');
const { compile } = require('./chalk/compiler');
const { Runtime } = require('./chalk/runtime');
const { executeCommand, formatProof } = require('./chalk/terminal');
const save = require('./chalk/save');

function load(systemPath, contentPath) {
  const sysSrc = fs.readFileSync(systemPath, 'utf8');
  const sysAst = parseSystem(sysSrc, systemPath);
  let contentAst = null;
  if (contentPath) contentAst = parseContent(fs.readFileSync(contentPath, 'utf8'), contentPath);
  const analysis = analyzeSystem(sysAst, contentAst);
  const ir = analysis.ok ? compile(sysAst, analysis) : null;
  return { sysAst, contentAst, analysis, ir };
}

function printDiagnostics(diags) {
  for (const d of diags) {
    console.error(`  ${d.code} ${d.file}:${d.line}:${d.col}  ${d.message}`);
  }
}

function main() {
  const argv = process.argv.slice(2);
  const cmd = argv[0];
  const files = [];
  for (let i = 1; i < argv.length; i++) {
    if (argv[i].startsWith('--')) { i++; continue; }
    files.push(argv[i]);
  }
  const flag = (name, def) => {
    const i = argv.indexOf('--' + name);
    return i >= 0 ? argv[i + 1] : def;
  };
  if (!cmd || cmd === 'help' || !files.length) {
    console.log('用法：');
    console.log('  node src/cli.js validate <system.chalk> [content.chalkc]');
    console.log('  node src/cli.js run <system.chalk> <content.chalkc> --action Name [--args JSON] [--seed N]');
    console.log('  node src/cli.js terminal <system.chalk> <content.chalkc> [--seed N]');
    console.log('  node src/cli.js impact <system.chalk> <content.chalkc> --rule Name');
    console.log('  node src/cli.js prove <system.chalk> <content.chalkc> --pred Name --args JSON');
    console.log('  node src/cli.js save <system.chalk> <content.chalkc> --log actions.json --out save.json [--seed N]');
    console.log('  node src/cli.js load <system.chalk> <content.chalkc> --save save.json');
    console.log('  node src/cli.js migrate <system.chalk> <content.chalkc> --save old.json --migrations chain.json [--to V] [--out new.json]');
    console.log('  node src/cli.js replay <system.chalk> <content.chalkc> --save save.json');
    return;
  }
  let loaded;
  try { loaded = load(files[0], files[1]); }
  catch (e) { console.error('✗ 解析失败：', e.message); process.exit(1); }
  if (!loaded.analysis.ok) {
    console.error('✗ 编译失败：');
    printDiagnostics(loaded.analysis.diagnostics);
    process.exit(1);
  }
  const { ir, analysis } = loaded;
  const seed = Number(flag('seed', '1'));
  try {
    if (cmd === 'validate') {
      console.log(`✓ ${ir.systemName}：0 错误 · ${ir.rules.length} 规则 / ${Object.keys(ir.actions).length} 动作 / ${Object.keys(ir.phases).length} 阶段 / ${Object.keys(ir.commands).length} 命令`);
      return;
    }
    if (cmd === 'impact') {
      const rule = flag('rule', '');
      const r = ir.rules.find(x => x.name === rule);
      const affected = ir.depGraph.ruleToRules[rule] || [];
      const pred = r ? r.head.pred : null;
      // 传递闭包：规则头谓词 + 所有下游规则的头谓词，才算真正的修改影响面
      const preds = new Set(pred ? [pred] : []);
      const byName = new Map(ir.rules.map(x => [x.name, x]));
      for (const dn of affected) {
        const dr = byName.get(dn);
        if (dr) preds.add(dr.head.pred);
      }
      const collect = (map) => [...new Set([...preds].flatMap(p => map[p] || []))];
      const acts = collect(ir.depGraph.predicateToActions);
      const cons = collect(ir.depGraph.predicateToConstraints);
      const phases = collect(ir.depGraph.predicateToPhases);
      console.log(`规则 ${rule} (头谓词 ${pred || '?'}) 影响：`);
      console.log('  下游规则：' + (affected.length ? affected.join(', ') : '(无)'));
      console.log('  受影响动作：' + (acts.length ? acts.join(', ') : '(无)'));
      console.log('  受影响约束：' + (cons.length ? cons.join(', ') : '(无)'));
      console.log('  受影响阶段：' + (phases.length ? phases.join(', ') : '(无)'));
      return;
    }
    if (cmd === 'prove') {
      const rtProbe = new Runtime(ir, { seed, content: analysis.content });
      const pred = flag('pred', '');
      const args = JSON.parse(flag('args', '[]'));
      const proof = rtProbe.prove(pred, args);
      if (!proof) { console.log('无此派生事实（可能是 EDB 或不可推导）'); return; }
      console.log(formatProof(proof));
      return;
    }
    if (cmd === 'save') {
      const logPath = flag('log', '');
      if (!logPath) throw new save.SaveError('E_SAVE_FORMAT', 'save 命令需要 --log <actions.json>');
      const log = JSON.parse(fs.readFileSync(logPath, 'utf8'));
      if (!Array.isArray(log)) throw new save.SaveError('E_SAVE_FORMAT', '动作日志必须是数组');
      const rt = new Runtime(ir, { seed, content: analysis.content });
      for (let i = 0; i < log.length; i++) {
        const step = log[i];
        const r = rt.execute(step.action, step.args || {});
        if (!r.ok) {
          const ex = rt.explainUnavailable(step.action, step.args || {});
          console.error(`✗ 动作日志第 ${i + 1} 步失败：${step.action} ${JSON.stringify(step.args || {})} → ${r.reason}`);
          console.error('  诊断：' + JSON.stringify(ex));
          process.exit(1);
        }
      }
      const snap = save.snapshot(rt, { systemVersion: flag('system-version', save.LANG_VERSION) });
      const out = flag('out', '');
      const summary = `✓ 存档生成：${snap.checksum} · 阶段 ${snap.phase} · EDB ${snap.edb.length} 条 · 动作日志 ${snap.actionLog.length} 步${out ? ' → ' + out : ''}`;
      if (out) { fs.writeFileSync(out, JSON.stringify(snap, null, 2) + '\n', 'utf8'); console.log(summary); }
      else { console.error(summary); console.log(JSON.stringify(snap, null, 2)); }
      return;
    }
    if (cmd === 'load' || cmd === 'migrate' || cmd === 'replay') {
      const savePath = flag('save', '');
      if (!savePath) throw new save.SaveError('E_SAVE_FORMAT', `${cmd} 命令需要 --save <save.json>`);
      const text = fs.readFileSync(savePath, 'utf8');
      if (cmd === 'replay') {
        const r = save.replaySave(ir, text, { content: analysis.content });
        if (!r.ok) {
          console.error('✗ 重放不一致：' + JSON.stringify(r));
          process.exit(1);
        }
        console.log(`✓ 重放一致：${r.steps} 步 · EDB 与 IDB 逐事实相同 · RNG/阶段一致`);
        return;
      }
      if (cmd === 'migrate') {
        const migPath = flag('migrations', '');
        if (!migPath) throw new save.SaveError('E_MIGRATION_FORMAT', 'migrate 命令需要 --migrations <chain.json>');
        const table = fs.readFileSync(migPath, 'utf8');
        const res = save.migrate(text, table, {
          to: flag('to', ir.langVersion), ir, content: analysis.content,
        });
        const out = flag('out', '');
        if (out) fs.writeFileSync(out, JSON.stringify(res.save, null, 2) + '\n', 'utf8');
        const active = res.changes.filter(c => c.active);
        const report = [
          `✓ 迁移完成：${res.save.systemVersion} · ${res.hops.length ? res.hops.join(' → ') : '(无需迁移)'}`,
          `  操作 ${res.changes.length} 项（生效 ${active.length} 项）：` +
            (active.length ? active.map(c => c.hop + ' ' + c.op).join(', ') : '(无)'),
          `  默认补齐 ${res.defaults.length} 条 · 阶段 ${res.save.phase} · EDB ${res.save.edb.length} 条 · 校验和 ${res.save.checksum}`,
          '  注：迁移不重写 actionLog；仅当动作语义与旧版一致时 replay 才逐事实可比。',
        ].join('\n');
        if (out) { fs.writeFileSync(out, JSON.stringify(res.save, null, 2) + '\n', 'utf8'); console.log(report + '\n  输出：' + out); }
        else { console.error(report); console.log(JSON.stringify(res.save, null, 2)); }
        return;
      }
      const res = save.deserialize(text, ir, {
        migrations: flag('migrations') ? fs.readFileSync(flag('migrations'), 'utf8') : null,
        to: flag('to', undefined), content: analysis.content,
      });
      console.log(`✓ 存档校验通过：${res.save.checksum} · 系统版本 ${res.save.systemVersion} · 阶段 ${res.save.phase}`);
      console.log(`  PROPERTY DEFAULT 补齐 ${res.defaults.length} 条 · EDB ${res.save.edb.length} 条 · 动作日志 ${res.save.actionLog.length} 步`);
      console.log('  事实：' + res.runtime.facts.keys().join('\n  '));
      return;
    }
    const rt = new Runtime(ir, { seed, content: analysis.content });
    if (cmd === 'run') {
      const action = flag('action', '');
      const args = JSON.parse(flag('args', '{}'));
      const res = rt.execute(action, args);
      console.log('执行：', JSON.stringify(res));
      console.log('阶段：', rt.phase);
      console.log('事实：', rt.facts.keys().join('\n  '));
      return;
    }
    if (cmd === 'terminal') {
      const readline = require('readline');
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: '> ' });
      console.log('可用命令：' + Object.keys(ir.commands).join(', '));
      console.log('投影：');
      for (const f of rt.facts.all()) console.log('  ' + f.pred + '(' + f.args.join(', ') + ')');
      rl.prompt();
      const session = { self: flag('self', 'self') };
      rl.on('line', (line) => {
        if (line.trim() === 'exit') { rl.close(); return; }
        const r = executeCommand(rt, line, session);
        if (!r.ok) console.log('✗ ' + (r.message || r.reason));
        else {
          console.log('✓ ' + r.diff.map(d => d.op + ' ' + d.fact).join(', '));
          if (r.draws && r.draws.length) console.log('  随机：' + JSON.stringify(r.draws));
        }
        rl.prompt();
      });
      return;
    }
    console.error('✗ 未知命令 ' + cmd);
    process.exit(1);
  } catch (e) {
    if (e instanceof save.SaveError) {
      console.error(`✗ ${e.code} ${e.message}`);
      if (e.detail) console.error('  ' + JSON.stringify(e.detail));
    } else {
      console.error('✗ ' + (e.code || 'E_CLI') + ' ' + e.message);
    }
    process.exit(1);
  }
}

main();
