'use strict';

// 《CHALK 语言之书》（docs/CHALK-BOOK.md）可执行示例校验（零第三方依赖）。
// 目的：书里的「完整案例」不能只是排版好看——必须是当前实现能逐字跑出来的。
// 覆盖：
//   1) 结构与围栏统计（16 章、chalk/chalkc 围栏数量下限）；
//   2) 第 1 章 1.1「最小的程序」：validate + query 输出与书中逐字一致；
//   3) 第 15 章「酒馆悬赏」：从书中抽出 system.chalk / content.chalkc，按 15.5 的十条命令实跑，
//      校验输出关键行（valid / rows / UNAVAILABLE / committed / rngDraws / checksum / replay / proven）
//      与书中所写一致，并核对书中确实写了这些输出。

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { removeTmpDir } = require('../helpers/tmp-clean');

const ROOT = path.resolve(__dirname, '..', '..');
const BOOK = path.join(ROOT, 'docs', 'CHALK-BOOK.md');
const TMP_ABS = path.join(ROOT, 'tests', 'book', `.tmp-book-${process.pid}`);

let pass = 0;
let fail = 0;
function check(name, cond, detail) {
  if (cond) { pass++; console.log(`ok ${pass + fail}: ${name}`); }
  else {
    fail++; console.log(`FAIL: ${name}${detail === undefined ? '' : ` -> ${String(detail).slice(0, 400)}`}`);
  }
}

function sliceChapter(text, startHeading, endHeading) {
  const a = text.indexOf(startHeading);
  if (a < 0) return '';
  const b = endHeading ? text.indexOf(endHeading, a + startHeading.length) : -1;
  return b < 0 ? text.slice(a) : text.slice(a, b);
}

function firstFence(section, lang) {
  const re = new RegExp('```' + lang + '\\r?\\n([\\s\\S]*?)```');
  const m = section.match(re);
  return m ? m[1].replace(/\r\n/g, '\n') : null;
}

function countFences(text, lang) {
  const re = new RegExp('```' + lang + '(?:\\r?\\n|\\s)', 'g');
  return (text.match(re) || []).length;
}

function runCli(args, cwd) {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'src', 'cli.js'), ...args], {
    cwd, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
  });
  return { status: r.status, out: `${r.stdout || ''}${r.stderr || ''}` };
}

function expectOut(label, res, needles, wantStatus) {
  const statusOk = wantStatus === undefined ? true : res.status === wantStatus;
  const missing = needles.filter(n => !res.out.includes(n));
  check(`${label}（退出码 ${wantStatus === undefined ? '0' : wantStatus}，输出含 ${needles.length} 个关键串）`,
    statusOk && missing.length === 0,
    `status=${res.status} missing=${JSON.stringify(missing)} out=${res.out.split('\n').slice(0, 6).join(' / ')}`);
}

function main() {
  check('docs/CHALK-BOOK.md 存在且非空', fs.existsSync(BOOK) && fs.statSync(BOOK).size > 50000, BOOK);
  const text = fs.readFileSync(BOOK, 'utf8').replace(/\r\n/g, '\n');

  // --- 1) 结构 ---
  const chapterHeads = text.match(/^# 第 \d+ 章 /gm) || [];
  check('全书 16 章标题齐全（第 1 章…第 16 章）',
    chapterHeads.length === 16 && Array.from({ length: 16 }, (_, i) => `# 第 ${i + 1} 章 `).every(h => text.includes(h)),
    chapterHeads.length);
  const parts = (text.match(/^# 第[一二三四五]部 /gm) || []).length;
  check('全书 5 部结构齐全', parts === 5, parts);
  const nChalk = countFences(text, 'chalk');
  const nChalkc = countFences(text, 'chalkc');
  check('代码围栏数量下限（chalk ≥ 40、chalkc ≥ 6、powershell ≥ 30、text ≥ 30）',
    nChalk >= 40 && nChalkc >= 6 && countFences(text, 'powershell') >= 30 && countFences(text, 'text') >= 30,
    `chalk=${nChalk} chalkc=${nChalkc}`);

  fs.mkdirSync(TMP_ABS, { recursive: true });
  try {
    // --- 2) 第 1 章 1.1 最小程序 ---
    const ch1 = sliceChapter(text, '# 第 1 章 ', '# 第 2 章 ');
    const ch1System = firstFence(ch1, 'chalk');
    const ch1Content = firstFence(ch1, 'chalkc');
    check('第 1 章含最小程序 chalk/chalkc 围栏', !!ch1System && !!ch1Content);
    if (ch1System && ch1Content) {
      const d1 = path.join(TMP_ABS, 'ch1');
      fs.mkdirSync(d1, { recursive: true });
      fs.writeFileSync(path.join(d1, 'system.chalk'), ch1System, 'utf8');
      fs.writeFileSync(path.join(d1, 'content.chalkc'), ch1Content, 'utf8');
      expectOut('第 1 章 validate',
        runCli(['validate', '--system', 'system.chalk', '--content', 'content.chalkc'], d1),
        ['valid: true',
          'tables: static=1, save=1; rules=0/0; constraints=0; operations=0; commands=0; strata=1',
          'contentPack: shop v1'], 0);
      expectOut('第 1 章 query',
        runCli(['query', '--system', 'system.chalk', '--content', 'content.chalkc',
          '--query', 'SELECT name, price FROM Item ORDER BY id ASC'], d1),
        ['name:String | price:Int', '"Potion" | 10', '"Sword" | 100', 'rows: 2/2 revision=0'], 0);
    }

    // --- 3) 第 15 章 酒馆悬赏 ---
    const ch15 = sliceChapter(text, '# 第 15 章 ', '# 第 16 章 ');
    const sys = firstFence(ch15, 'chalk');
    const cnt = firstFence(ch15, 'chalkc');
    check('第 15 章含酒馆悬赏 system.chalk / content.chalkc 围栏', !!sys && !!cnt);
    if (!sys || !cnt) { removeTmpDir(TMP_ABS); return; }

    const d15 = path.join(TMP_ABS, 'ch15');
    fs.mkdirSync(d15, { recursive: true });
    fs.writeFileSync(path.join(d15, 'system.chalk'), sys, 'utf8');
    fs.writeFileSync(path.join(d15, 'content.chalkc'), cnt, 'utf8');

    const base = ['--system', 'system.chalk', '--content', 'content.chalkc'];
    const s = [
      // ① 校验
      { label: '15.5 ① validate', args: ['validate', ...base], want: 0,
        needles: ['valid: true', 'tables: static=1, save=2; rules=2/2; constraints=3; operations=2; commands=2; strata=1', 'contentPack: tavern v1'] },
      // ② 谁能接什么
      { label: '15.5 ② query CanTake（初始 3 条）',
        args: ['query', ...base, '--query', 'SELECT hero, bounty FROM CanTake ORDER BY hero ASC, bounty ASC'], want: 0,
        needles: ['hero:Int | bounty:Int', '1 | 1', '2 | 1', '2 | 2', 'rows: 3/3 revision=0'] },
      // ③ 悬赏表
      { label: '15.5 ③ query Bounty（枚举输出为字符串）',
        args: ['query', ...base, '--query', 'SELECT id, title, reward, difficulty FROM Bounty ORDER BY id ASC'], want: 0,
        needles: ['id:Int | title:String | reward:Int | difficulty:Difficulty', '1 | "Slime Hunt" | 10 | "easy"', '2 | "Dragon Slayer" | 100 | "hard"', 'rows: 2/2 revision=0'] },
      // ④ 不该发生的接单 → UNAVAILABLE，退出码 2
      { label: '15.5 ④ dry-run 不可用（UNAVAILABLE，退出码 2）',
        args: ['dry-run', ...base, '--command', 'take_bounty', '--args', '{"hero":1,"bounty":2}'], want: 2,
        needles: ['UNAVAILABLE (CanTake(hero, bounty))'] },
      // ⑤ 第一次写 revision 0 → 1
      { label: '15.5 ⑤ execute take_bounty（s1 存档）',
        args: ['execute', ...base, '--command', 'take_bounty', '--args', '{"hero":2,"bounty":2}',
          '--expected-revision', '0', '--request-id', 't1', '--save-out', 's1.json', '--seed', '20261227'], want: 0,
        needles: ['committed: take_bounty -> TakeBounty revision 0 -> 1', '+ Contract: [[2,2,1]]',
          'saved: s1.json checksum=fnv1a:b0870c5c revision=1'] },
      { label: '15.5 ⑥ CanTake 变 2 条', args: ['query', ...base, '--query', 'SELECT hero, bounty FROM CanTake ORDER BY hero ASC, bounty ASC', '--save-in', 's1.json'], want: 0,
        needles: ['rows: 2/2 revision=1'] },
      { label: '15.5 ⑥ ContractCount 视图', args: ['query', ...base, '--query', 'SELECT hero, total FROM ContractCount ORDER BY hero ASC', '--save-in', 's1.json'], want: 0,
        needles: ['hero:Int | total:Int', '2 | 1', 'rows: 1/1 revision=1'] },
      // ⑦ 完成悬赏：随机 9，金币 0 → 109
      { label: '15.5 ⑦ execute finish_bounty（s2 存档，rngDraws=1）',
        args: ['execute', ...base, '--command', 'finish_bounty', '--args', '{"hero":2,"bounty":2}',
          '--expected-revision', '1', '--request-id', 't2', '--save-in', 's1.json', '--save-out', 's2.json', '--seed', '20261227'], want: 0,
        needles: ['committed: finish_bounty -> FinishBounty revision 1 -> 2', '- Contract: [[2,2,1]]',
          '~ Hero[2]: gold: 0 -> 109', 'rngDraws: 1', 'saved: s2.json checksum=fnv1a:0d7855b5 revision=2'] },
      // ⑧ 最终状态
      { label: '15.5 ⑧ query Hero（最终金币 5 / 109）',
        args: ['query', ...base, '--query', 'SELECT id, gold FROM Hero ORDER BY id ASC', '--save-in', 's2.json'], want: 0,
        needles: ['id:Int | gold:Int', '1 | 5', '2 | 109', 'rows: 2/2 revision=2'] },
      // ⑨ 存档校验与重放
      { label: '15.5 ⑨ save verify s2',
        args: ['save', 'verify', ...base, '--save', 's2.json'], want: 0,
        needles: ['"saveId": "s2.json"', '"valid": true', '"checksumOk": true', '"contractOk": true', '"invariantsOk": true'] },
      { label: '15.5 ⑨ replay s2',
        args: ['replay', ...base, '--save', 's2.json'], want: 0,
        needles: ['replay ok: steps=2 revision=2 rng=20261227->1851827040'] },
      // ⑩ 证明一条规则推论
      { label: '15.5 ⑩ prove CanTake [1,1]',
        args: ['prove', ...base, '--relation', 'CanTake', '--tuple', '[1,1]'], want: 0,
        needles: ['"proven": true'] },
    ];
    for (const st of s) expectOut(st.label, runCli(st.args, d15), st.needles, st.want);

    // 书中确实写下了这些被校验的输出（书与实跑互相咬合）
    const bookNeedles = [
      'valid: true',
      'rows: 3/3 revision=0',
      'UNAVAILABLE (CanTake(hero, bounty))',
      'saved: s1.json checksum=fnv1a:b0870c5c revision=1',
      'rngDraws: 1',
      'saved: s2.json checksum=fnv1a:0d7855b5 revision=2',
      'replay ok: steps=2 revision=2 rng=20261227->1851827040',
      'proven: true',
    ];
    const absent = bookNeedles.filter(n => !ch15.includes(n));
    check('书中写下的关键输出与实跑结果逐字一致（8 个锚点）', absent.length === 0, absent);

    // 失败路径：按书中 15.6「再次用 --expected-revision 0 执行 → E_STALE_REVISION」，且不得落盘
    const stale = runCli(['execute', ...base, '--command', 'take_bounty', '--args', '{"hero":1,"bounty":1}',
      '--expected-revision', '0', '--request-id', 't-stale', '--save-in', 's2.json', '--save-out', 'stale.json', '--seed', '20261227'], d15);
    check('15.6 过期 revision → E_STALE_REVISION 且不产生存档',
      stale.status !== 0 && !fs.existsSync(path.join(d15, 'stale.json')) && /E_STALE_REVISION/.test(stale.out),
      `status=${stale.status} out=${stale.out.split('\n')[0]}`);
  } finally {
    removeTmpDir(TMP_ABS);
  }
}

main();
console.log(`BOOK-VERIFY pass=${pass} fail=${fail}`);
process.exit(fail === 0 ? 0 : 1);
