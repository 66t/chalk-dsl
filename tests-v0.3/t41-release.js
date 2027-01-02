'use strict';

// T-41 0.3 规范收口与发布校验（R4-5；照 RM-35 的 T-35-01…08 模式）。
//   T-41-01 v0.3 单文件规范：头部标记 + 卷 A/卷 B + 卷 B 与 v0.2 全文逐字相等
//   T-41-02 卷 A 条款要点：A.1–A.9、S-08-01…06、EBNF、FieldBlock、64、0 新错误码、J1/J3、T-40/T-41 互查
//   T-41-03 RELEASE-NOTES-v0.3：内部版本口径、交付、快速开始、0.2 → 0.3 启用与迁移、验证结论、限制、证据索引；关键链接目标存在
//   T-41-04 版本口径与状态同步：VERSIONING / README / docs README / 0.2 README / 10-ROADMAP / 14 / 15 / GOALS / data/r4 README / rm42-summary；cli 用法 --lang <0.1|0.2|0.3|0.4>；默认仍 0.1
//   T-41-05 冻结面保持：v0.1 规范 164 条款、v0.2 规范卷 B 与 v0.1 逐字相等、RELEASE-NOTES-v0.2 未改、examples/tests 套件在位
//   T-41-06 Gate R4 证据：rm42-summary.json gateR4 全达成 + release + followUps；landing map、14 §8.1 检查单全勾、路线图 Gate R4 达成判定

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { ROOT, runCli, makeTmpDir, removeTmpDir } = require('./lib/harness');

const SPEC_V01 = 'docs/spec/CHALK-SPEC-v0.1.md';
const SPEC_V02 = 'docs/spec/CHALK-SPEC-v0.2.md';
const SPEC_V03 = 'docs/spec/CHALK-SPEC-v0.3.md';
const RN_V01 = 'docs/RELEASE-NOTES-v0.1.md';
const RN_V02 = 'docs/RELEASE-NOTES-v0.2.md';
const RN_V03 = 'docs/RELEASE-NOTES-v0.3.md';
const R4_DIR = 'docs/0.2/data/r4';

const BEGIN_V02 = '<!-- BEGIN SPEC-V0.2 VERBATIM -->';
const END_V02 = '<!-- END SPEC-V0.2 VERBATIM -->';
const BEGIN_V01 = '<!-- BEGIN SPEC-V0.1 VERBATIM -->';
const END_V01 = '<!-- END SPEC-V0.1 VERBATIM -->';

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function norm(s) {
  return s.replace(/\r\n/g, '\n');
}

function sliceVerbatim(text, begin, end) {
  const b = text.indexOf(begin);
  const e = text.indexOf(end);
  assert.ok(b >= 0 && e > b, `应有逐字内嵌起止标记（${begin}）`);
  assert.strictEqual((text.match(new RegExp(begin + '(?=\\r?\\n)', 'g')) || []).length, 1, `BEGIN 标记应唯一：${begin}`);
  return text.slice(b + begin.length + 1, e);
}

function run() {
  const results = [];
  const t = (id, title, fn) => {
    try { fn(); results.push({ id, title, ok: true }); }
    catch (e) { results.push({ id, title, ok: false, detail: String((e && e.message) || e).replace(/\s+/g, ' ').slice(0, 360) }); }
  };

  // ---------- T-41-01 v0.3 单文件规范 ----------
  t('T-41-01/spec-single-file', 'v0.3 规范为单文件：头部标记 + 卷 A/卷 B + 卷 B 与 v0.2 全文逐字相等', () => {
    const spec = norm(read(SPEC_V03));
    assert.ok(/^# CHALK 语言与运行时规范 v0\.3/m.test(spec), '标题应标明 v0.3');
    assert.ok(spec.includes('SPEC-VERSION: 0.3'), 'SPEC-VERSION: 0.3');
    assert.ok(/RELEASED: 2026-12-31/.test(spec), 'RELEASED: 2026-12-31');
    assert.ok(spec.includes('LANGUAGE-VERSION: "0.3"'), 'LANGUAGE-VERSION: "0.3"');
    assert.ok(spec.includes('# 卷 A'), '应有卷 A（0.3 增补条款）');
    assert.ok(spec.includes('# 卷 B'), '应有卷 B（v0.2 全文）');
    assert.strictEqual((spec.match(new RegExp(END_V02, 'g')) || []).length, 1, 'END 标记应唯一');
    const embedded = sliceVerbatim(spec, BEGIN_V02, END_V02);
    const v02 = norm(read(SPEC_V02));
    assert.strictEqual(embedded, v02, '卷 B 应与 v0.2 规范全文逐字相等');
    assert.ok(embedded.includes('SPEC-VERSION: 0.2'), '卷 B 应保留 v0.2 头部标记');
  });

  // ---------- T-41-02 卷 A 条款要点 ----------
  t('T-41-02/volume-a-clauses', '卷 A 含 A.1–A.9、S-08-01…06、EBNF、FieldBlock、64、0 新错误码、J1/J3、T-40/T-41 互查', () => {
    const spec = norm(read(SPEC_V03));
    const a = spec.slice(0, spec.indexOf(BEGIN_V02));
    for (const sec of ['## A.1', '## A.2', '## A.3', '## A.4', '## A.5', '## A.6', '## A.7', '## A.8', '## A.9']) {
      assert.ok(a.includes(sec), `卷 A 应包含章节 ${sec}`);
    }
    for (const clause of ['S-08-01', 'S-08-02', 'S-08-03', 'S-08-04', 'S-08-05', 'S-08-06']) {
      assert.ok(a.includes(clause), `卷 A 应包含条款 ${clause}`);
    }
    for (const kw of [
      'FieldBlock', 'ApplyArg', 'TableBodyItem', 'MAX_FIELD_BLOCK_ITEMS', '64',
      'E_TEMPLATE_LIMIT', 'E_TEMPLATE_ARG', 'E_PARSE_EXPECTED', 'E_SEM_DUPLICATE', 'E_SEM_NO_KEY',
      'E_TYPE_UNKNOWN', 'E_SEM_UNDEFINED', 'E_SAVE_FORMAT', 'languageVersion', 'T-40', 'T-41', 'Gate R4',
    ]) {
      assert.ok(a.includes(kw), `卷 A 应包含 ${kw}`);
    }
    assert.ok(/0\s*新错误码|0 个新错误码/.test(a), '卷 A 应写明 0 新错误码');
    assert.ok(a.includes('J1') && a.includes('J3'), '卷 A 应写明存档兼容 J1 + J3');
    assert.ok(a.includes('64') && a.includes('16') && a.includes('200') && a.includes('2000'), '卷 A 应写明 64/16/200/2000 限制');
    assert.ok(a.includes('T-41-01') && a.includes('T-41-06'), '卷 A A.7 应列入 T-41 发布校验');
  });

  // ---------- T-41-03 发布说明 ----------
  t('T-41-03/release-notes', 'RELEASE-NOTES-v0.3：内部版本口径、交付、快速开始、迁移、验证结论、限制、证据索引；链接存在', () => {
    assert.ok(fs.existsSync(path.join(ROOT, RN_V03)), 'RELEASE-NOTES-v0.3.md 应存在');
    const rn = norm(read(RN_V03));
    assert.ok(rn.includes('不是 1.0') && rn.includes('不是正式发布'), '应写明不是 1.0 / 不是正式发布');
    assert.ok(rn.includes('CHALK 0.3 版本说明') && rn.includes('内部版本'), '应标明 0.3 版本说明 / 内部版本');
    assert.ok(rn.includes('未对外发布'), '应标明未对外发布');
    assert.ok(rn.includes('RELEASE-NOTES-v0.2.md'), '应保留 0.2 基线版本说明链接');
    for (const sec of [
      '## 1. 0.3 做了什么', '## 2. 快速开始', '## 3. 0.2 → 0.3 启用与迁移',
      '## 4. 验证与验收结论', '## 5. 已知限制与残余', '## 6. 证据索引',
    ]) {
      assert.ok(rn.includes(sec), `发布说明应含章节「${sec}」`);
    }
    for (const kw of [
      '结构化字段块实参', 'S-08-01', 'MAX_FIELD_BLOCK_ITEMS', 'E_SAVE_FORMAT', 'RM-52',
      'CHALK-SPEC-v0.3', 'node tests-v0.3/run.js', 'node scripts/run-all.js --with-verify',
      '78/78', '20/20', '26/26', 'Gate R4', '--lang 0.3',
    ]) {
      assert.ok(rn.includes(kw), `发布说明应包含 ${kw}`);
    }
    for (const sub of ['### 3.1 启用 0.3', '### 3.2 ', '### 3.3 存档、内容包与工具']) {
      assert.ok(rn.includes(sub), `迁移指南应含「${sub}」`);
    }
    const docsDir = path.join(ROOT, 'docs');
    for (const rel of [
      'spec/CHALK-SPEC-v0.3.md', 'spec/CHALK-SPEC-v0.2.md', 'spec/CHALK-SPEC-v0.1.md',
      '0.2/15-SPEC-0.3-S08-DRAFT.md', '0.2/14-R4-METAPROG-CHARTER.md',
      'adr/0026-r4-structured-field-block-args.md', '0.2/11-DECISIONS.md', '0.2/10-ROADMAP.md',
      '0.2/data/r4/README.md', '../tests-v0.3/README.md', '0.2/09-EXPRESSION-COST.md',
      'RELEASE-NOTES-v0.2.md', 'RELEASE-NOTES-v0.1.md', 'VERSIONING.md',
    ]) {
      assert.ok(rn.includes(`](${rel})`), `发布说明应链接 ${rel}`);
      assert.ok(fs.existsSync(path.resolve(docsDir, rel)), `链接目标应存在: ${rel}`);
    }
  });

  // ---------- T-41-04 版本口径与状态同步 ----------
  t('T-41-04/version-sync', '版本口径与状态同步（VERSIONING/README/docs README/0.2 README/ROADMAP/14/15/GOALS/data r4）；cli 用法 --lang <0.1|0.2|0.3|0.4>；默认仍 0.1；CLI 三快修（explain 文本、未知旗标拒绝、--lang 提示）', () => {
    const versioning = read('docs/VERSIONING.md');
    assert.ok(versioning.includes('CHALK-SPEC-v0.3.md') && versioning.includes('RELEASE-NOTES-v0.3.md'), 'VERSIONING 应链接 0.3 规范与发布说明');
    assert.ok(versioning.includes('R4-5') && versioning.includes('Gate R4 达成'), 'VERSIONING 应记 R4-5 与 Gate R4 达成');
    assert.ok(versioning.includes('0.2 内部发布') && versioning.includes('## 4. 2026-12-31 更新：0.2 内部发布'), 'VERSIONING 应保留 0.2 内部发布段');

    const readme = read('README.md');
    assert.ok(readme.includes('CHALK-SPEC-v0.3.md') && readme.includes('RELEASE-NOTES-v0.3.md'), 'README 应链接 0.3 规范与发布说明');
    assert.ok(readme.includes('Gate R4 达成') && readme.includes('tests-v0.3'), 'README 应记 Gate R4 达成与 tests-v0.3');
    for (const kw of ['0.2 内部发布', 'RELEASE-NOTES-v0.2.md', '78/78', 'T-35', 'package-release.js']) {
      assert.ok(readme.includes(kw), `README 应保留 ${kw}`);
    }

    const docsReadme = read('docs/README.md');
    assert.ok(docsReadme.includes('CHALK-SPEC-v0.3.md') && docsReadme.includes('RELEASE-NOTES-v0.3.md'), 'docs/README 应链接 0.3 规范与发布说明');
    assert.ok(docsReadme.includes('R4-5') && docsReadme.includes('Gate R4 达成'), 'docs/README 应记 R4-5 / Gate R4 达成');
    assert.ok(docsReadme.includes('RM-35 完成') && docsReadme.includes('Gate R3 达成') && docsReadme.includes('78/78'), 'docs/README 应保留 RM-35 / Gate R3 / 78/78');

    const r02 = read('docs/0.2/README.md');
    assert.ok(r02.includes('CHALK-SPEC-v0.3.md') && r02.includes('R4-5') && r02.includes('Gate R4 达成'), 'docs/0.2/README 应记 R4-5 / Gate R4 / 规范');
    assert.ok(r02.includes('RM-35 完成') && r02.includes('Gate R3 达成') && r02.includes('78/78'), 'docs/0.2/README 应保留 RM-35 / Gate R3 / 78/78');

    const roadmap = read('docs/0.2/10-ROADMAP.md');
    assert.ok(roadmap.includes('Gate R4 达成判定'), '10-ROADMAP 应含 Gate R4 达成判定');
    assert.ok(roadmap.includes('../spec/CHALK-SPEC-v0.3.md') && roadmap.includes('../RELEASE-NOTES-v0.3.md'), '10-ROADMAP 应链接 0.3 规范与发布说明');
    assert.ok(roadmap.includes('R4-5'), '10-ROADMAP 应记 R4-5');
    assert.ok(roadmap.includes('RM-35') && roadmap.includes('Gate R3 达成') && roadmap.includes('R3 收口'), '10-ROADMAP 应保留 R3 记录');

    const charter = read('docs/0.2/14-R4-METAPROG-CHARTER.md');
    assert.ok(charter.includes('R4-5') && charter.includes('Gate R4 达成'), '14 应记 R4-5 与 Gate R4 达成');

    const draft = read('docs/0.2/15-SPEC-0.3-S08-DRAFT.md');
    assert.ok(draft.includes('v1.3') && draft.includes('CHALK-SPEC-v0.3.md'), '15 应升 v1.3 并指向 0.3 单文件规范');
    assert.ok(draft.includes('APPLY StatsTable(BossStats, { id Int, hp Int, max_hp Int, atk Int, def Int, rage Int, KEY(id) })'), '15 §3.3 的 BossStats 示例应为单一键写法（KEY(id)，不与 PRIMARY KEY 并存）');
    assert.ok(!draft.includes('BossStats, { id Int PRIMARY KEY, hp Int, max_hp Int, atk Int, def Int, rage Int, KEY(id) })'), '15 §3.3 不应保留同时 PRIMARY KEY 与 KEY(id) 的示例（会触发既有 E_SEM_DUPLICATE）');

    const goals = read('docs/CHALK-0.2-GOALS.md');
    assert.ok(goals.includes('R4-5') && goals.includes('Gate R4 达成'), 'GOALS 应记 R4-5 与 Gate R4 达成');

    const r4Readme = read(`${R4_DIR}/README.md`);
    assert.ok(r4Readme.includes('R4-5') && r4Readme.includes('Gate R4 达成') && r4Readme.includes('T-41'), 'data/r4/README 应记 R4-5 / Gate R4 / T-41');
    const summary = JSON.parse(read(`${R4_DIR}/rm42-summary.json`));
    assert.ok(summary.stage.includes('R4-5'), 'rm42-summary.stage 应含 R4-5');

    const cli = read('src/cli.js');
    assert.ok(cli.includes('--lang <0.1|0.2|0.3|0.4|0.5>'), 'cli 用法应写 --lang <0.1|0.2|0.3|0.4|0.5>（0.5 增条件效果）');
    assert.ok(!cli.includes('--lang <0.1|0.2|0.3>'), 'cli 用法不应残留旧 --lang <0.1|0.2|0.3>');
    assert.ok(!cli.includes('--lang <0.1|0.2>'), 'cli 用法不应残留 --lang <0.1|0.2>');
    assert.ok(cli.includes('（0.1 / 0.2 / 0.3 / 0.4）'), 'cli --lang 值错误消息应含 0.4');

    // 默认 0.4（2027-01-01 决策 D1）；0.1 显式回退；0.3 显式启用可用
    const vdef = runCli(['validate', '--system', 'examples/buy-item/system.chalk', '--content', 'examples/buy-item/content.chalkc', '--json']);
    assert.strictEqual(vdef.status, 0, `默认 CLI 应退出 0: ${vdef.stderr}`);
    assert.ok(vdef.json && vdef.json.data && vdef.json.data.valid === true, '默认 CLI 应 valid');
    assert.strictEqual(vdef.json.data.summary.languageVersion, '0.4', '默认语言版本应为 0.4（"0.4"）');
    const v01 = runCli(['validate', '--lang', '0.1', '--system', 'examples/buy-item/system.chalk', '--content', 'examples/buy-item/content.chalkc', '--json']);
    assert.strictEqual(v01.status, 0, `0.1 CLI 应退出 0: ${v01.stderr}`);
    assert.strictEqual(v01.json.data.summary.languageVersion, '0.9-r1', '0.1 显式回退应为 "0.9-r1"');
    const v03 = runCli(['validate', '--lang', '0.3', '--system', 'tests-v0.3/fixtures/t40/syntax.chalk', '--content', 'tests-v0.3/fixtures/t40/syntax.chalkc', '--json']);
    assert.strictEqual(v03.status, 0, `0.3 CLI 应退出 0: ${v03.stderr}`);
    assert.strictEqual(v03.json.data.summary.languageVersion, '0.3', '--lang 0.3 应得 "0.3"');

    // ---- CLI 三快修（2026-12-31，审计 A1-P1-3 / A3-P1-03 / A1-P1-2）----
    const buy = ['--system', 'examples/buy-item/system.chalk', '--content', 'examples/buy-item/content.chalkc'];
    // 1) explain 文本渲染：成功与不可用均与 Host 同源，不出现 undefined
    const exOk = runCli(['explain', ...buy, '--command', 'buy', '--args', '{"player":1,"item":1,"quantity":1}']);
    assert.strictEqual(exOk.status, 0, `explain 可用应退出 0: ${exOk.stdout}${exOk.stderr}`);
    assert.ok(!/undefined/.test(exOk.stdout), `explain 可用文本不应出现 undefined: ${exOk.stdout}`);
    assert.ok(exOk.stdout.includes('available: true') && exOk.stdout.includes('bindings: {') && exOk.stdout.includes('wouldDrawRng: false'), `explain 可用文本形状: ${exOk.stdout}`);
    const exUn = runCli(['explain', ...buy, '--command', 'buy', '--args', '{"player":1,"item":2,"quantity":1}']);
    assert.strictEqual(exUn.status, 2, `explain 不可用应退出 2: ${exUn.stdout}${exUn.stderr}`);
    assert.ok(!/undefined/.test(exUn.stdout), `explain 不可用文本不应出现 undefined: ${exUn.stdout}`);
    assert.ok(exUn.stdout.includes('available: false') && exUn.stdout.includes('failedStage: requires') && exUn.stdout.includes('failedGoal:'), `explain 不可用文本形状: ${exUn.stdout}`);

    // 2) 未知旗标拒绝（fail-closed）：--visibility 拼错不再被静默忽略
    const badFlag = runCli(['validate', ...buy, '--visiblity', 'policy.json', '--json']);
    assert.strictEqual(badFlag.status, 1, `未知旗标应退出 1: ${badFlag.stdout}${badFlag.stderr}`);
    assert.ok(badFlag.json && badFlag.json.ok === false && badFlag.json.code === 'E_ARG_TYPE', `未知旗标应 E_ARG_TYPE: ${badFlag.stdout}`);
    assert.ok(/未知选项: --visiblity/.test(badFlag.json.message) && /--visibility/.test(badFlag.json.message), `未知旗标消息应指明 --visiblity 并给出近似提示: ${badFlag.json.message}`);
    const badVis04 = runCli(['table', ...buy, '--lang', '0.4', '--visiblity', 'policy.json', '--viewer', '1', '--name', 'Inventory', '--json']);
    assert.strictEqual(badVis04.status, 1, `0.4 下 --visiblity 应退出 1: ${badVis04.stdout}${badVis04.stderr}`);
    assert.ok(badVis04.json && badVis04.json.code === 'E_ARG_TYPE' && /未知选项: --visiblity/.test(badVis04.json.message), `0.4 下 --visiblity 应拒绝而非返回行: ${badVis04.stdout}`);
    // 已知旗标不受影响（--visibility 仍生效：缺 --viewer 时应报 --viewer 而不是未知选项）
    const goodVis = runCli(['table', ...buy, '--lang', '0.4', '--visibility', 'tests-r5/fixtures/visibility/policy.json', '--name', 'Inventory', '--json']);
    assert.ok(goodVis.json && goodVis.json.code === 'E_ARG_MISSING' && /--viewer/.test(goodVis.json.message), `--visibility 应被识别并走到配对校验（缺 --viewer → E_ARG_MISSING，2027-01-01 阶段 1 S1-6）: ${goodVis.stdout.slice(0, 200)}`);
    assert.ok(!/未知选项/.test(goodVis.stdout), `--visibility 不应报未知选项: ${goodVis.stdout.slice(0, 200)}`);

    // 3) --lang 版本门控提示：0.1/0.2 写 0.3 字段块 → 消息含当前版本与 --lang 0.3
    const gate01 = runCli(['validate', '--lang', '0.1', '--system', 'tests-v0.3/fixtures/t40/base-block.chalk', '--content', 'tests-v0.3/fixtures/t40/base-block.chalkc']);
    assert.strictEqual(gate01.status, 1, `0.1 写 0.3 模型应退出 1: ${gate01.stdout}`);
    assert.ok(gate01.stdout.includes('ERROR E_PARSE_EXPECTED') && gate01.stdout.includes('--lang 0.3') && gate01.stdout.includes('当前 0.1'), `0.1 门控提示: ${gate01.stdout}`);
    const gate02 = runCli(['validate', '--lang', '0.2', '--system', 'tests-v0.3/fixtures/t40/base-block.chalk', '--content', 'tests-v0.3/fixtures/t40/base-block.chalkc']);
    assert.ok(gate02.stdout.includes('--lang 0.3') && gate02.stdout.includes('当前 0.2'), `0.2 门控提示: ${gate02.stdout}`);

    // ---- 审计第 3 项：CLI P2 与健壮性（A3-P2-03/04/05/06、A1-P2-7/10）----
    const ENV_KEYS = ['ok', 'kind', 'code', 'message', 'data', 'revision', 'workspaceId', 'phase', 'truncated', 'nextCursor', 'citations', 'diagnostics', 'apiVersion'].sort().join(',');
    // 缺值旗标：不再静默回落默认值，统一 E_ARG_MISSING（2027-01-01 阶段 1 S1-6：必填缺失 → E_ARG_MISSING）
    const missHuman = runCli(['validate', ...buy, '--lang']);
    assert.strictEqual(missHuman.status, 1, '缺值旗标应退出 1');
    assert.ok(missHuman.stdout.includes('ERROR E_ARG_MISSING') && missHuman.stdout.includes('--lang') && missHuman.stdout.includes('需要取值'), `缺值旗标文本: ${missHuman.stdout}`);
    const missJson = runCli(['validate', '--json', ...buy, '--lang']);
    assert.strictEqual(missJson.status, 1, '缺值旗标（--json）应退出 1');
    assert.ok(missJson.json && missJson.json.ok === false && missJson.json.code === 'E_ARG_MISSING', `缺值旗标应 13 字段错误信封: ${missJson.stdout}`);
    assert.strictEqual(Object.keys(missJson.json).sort().join(','), ENV_KEYS, '缺值旗标错误信封应为 13 字段');
    assert.ok(/--lang/.test(missJson.json.message) && /需要取值/.test(missJson.json.message), `缺值旗标消息: ${missJson.json.message}`);

    // 无命令 / --help 带 --json：输出完整 13 字段信封而非人类文本
    const noCmd = runCli(['--json']);
    assert.strictEqual(noCmd.status, 1, '无命令（--json）应退出 1');
    assert.ok(noCmd.json && noCmd.json.ok === false && noCmd.json.code === 'E_ARG_TYPE', `无命令应 E_ARG_TYPE 信封: ${noCmd.stdout}`);
    assert.strictEqual(Object.keys(noCmd.json).sort().join(','), ENV_KEYS, '无命令错误信封应为 13 字段');
    const helpJson = runCli(['--help', '--json']);
    assert.strictEqual(helpJson.status, 0, '--help --json 应退出 0');
    assert.ok(helpJson.json && helpJson.json.ok === true && helpJson.json.apiVersion === '1.0', `--help --json 应为成功信封: ${helpJson.stdout.slice(0, 120)}`);
    assert.strictEqual(Object.keys(helpJson.json).sort().join(','), ENV_KEYS, '--help 成功信封应为 13 字段');
    assert.ok(typeof helpJson.json.data.usage === 'string' && helpJson.json.data.usage.includes('--lang <0.1|0.2|0.3|0.4|0.5>'), 'has usage 应含 --lang 用法');

    // validate 文本输出显示语言版本；--help 标明 0.3 已内部发布 / 0.4 当前内部发布
    const vText01 = runCli(['validate', '--lang', '0.1', ...buy]);
    assert.strictEqual(vText01.status, 0, '0.1 validate 文本应退出 0');
    assert.ok(vText01.stdout.includes('valid: true (languageVersion=0.9-r1)'), `validate 文本应带语言版本（0.1）: ${vText01.stdout.split('\n')[0]}`);
    const vText03 = runCli(['validate', '--lang', '0.3', '--system', 'examples-v0.3/library/system.chalk', '--content', 'examples-v0.3/library/content.chalkc']);
    assert.strictEqual(vText03.status, 0, `examples-v0.3 validate 应退出 0: ${vText03.stdout}${vText03.stderr}`);
    assert.ok(vText03.stdout.includes('valid: true (languageVersion=0.3)'), `validate 文本应带语言版本（0.3）: ${vText03.stdout.split('\n')[0]}`);
    const helpText = runCli(['--help']);
    assert.ok(helpText.stdout.includes('0.3 已内部发布，0.4 当前内部发布'), '--help 应标明 0.3 已内部发布 / 0.4 当前内部发布');

    // A3-P2-05：原型同名标识符（__proto__ / toString）可作表名并正常查询；A3-P2-06：非法 UTF-8 拒绝而非替换为 U+FFFD
    const tmp = makeTmpDir('t41');
    try {
      fs.writeFileSync(path.join(tmp.abs, 'weird.chalk'),
        'MODULE main\nTABLE __proto__ { id Int PRIMARY KEY, name String }\nTABLE toString { id Int PRIMARY KEY }\n', 'utf8');
      fs.writeFileSync(path.join(tmp.abs, 'weird.chalkc'),
        'CONTENT PACK "p" VERSION 1;\n__proto__: (1, "a");\ntoString: (1);\n', 'utf8');
      const wv = runCli(['validate', '--system', `${tmp.rel}/weird.chalk`, '--content', `${tmp.rel}/weird.chalkc`, '--json']);
      assert.strictEqual(wv.status, 0, `原型同名表 validate 应通过: ${wv.stdout}${wv.stderr}`);
      assert.ok(wv.json && wv.json.ok === true && wv.json.data.valid === true, '原型同名表应 valid');
      const wq = runCli(['query', '--system', `${tmp.rel}/weird.chalk`, '--content', `${tmp.rel}/weird.chalkc`, '--query', 'SELECT * FROM __proto__', '--json']);
      assert.strictEqual(wq.status, 0, `原型同名表查询应通过: ${wq.stdout}${wq.stderr}`);
      assert.deepStrictEqual(wq.json.data.rows, [[1, 'a']], `__proto__ 表查询行: ${JSON.stringify(wq.json.data.rows)}`);
      fs.writeFileSync(path.join(tmp.abs, 'bad.chalk'), Buffer.from([0x54, 0x41, 0x42, 0x4c, 0x45, 0x20, 0xff, 0xfe, 0x0a]));
      fs.writeFileSync(path.join(tmp.abs, 'empty.chalkc'), 'CONTENT PACK "empty" VERSION 1;\n', 'utf8');
      const badUtf = runCli(['validate', '--system', `${tmp.rel}/bad.chalk`, '--content', `${tmp.rel}/empty.chalkc`, '--json']);
      assert.strictEqual(badUtf.status, 1, '非法 UTF-8 应退出 1');
      assert.ok(badUtf.json && badUtf.json.code === 'E_LEX_UNEXPECTED_CHAR', `非法 UTF-8 应 E_LEX_UNEXPECTED_CHAR: ${badUtf.stdout}`);
      assert.ok(/不是合法 UTF-8/.test(badUtf.json.message), `非法 UTF-8 消息: ${badUtf.json.message}`);
    } finally {
      removeTmpDir(tmp);
    }
  });

  // ---------- T-41-05 冻结面保持 ----------
  t('T-41-05/frozen-surfaces', '冻结面保持：v0.1 164 条款、v0.2 卷 B 与 v0.1 逐字相等、RELEASE-NOTES-v0.2 未改、examples/tests 在位', () => {
    const v01 = norm(read(SPEC_V01));
    assert.ok(v01.includes('SPEC-VERSION: 0.1'), 'v0.1 规范 SPEC-VERSION 应保持 0.1');
    assert.ok(v01.includes('FROZEN: 2026-12-27'), 'v0.1 规范 FROZEN 应保持 2026-12-27');
    const clauses = (v01.match(/^- \*\*[A-Z][A-Z0-9]*-\d+\*\*/gm) || []).length;
    assert.strictEqual(clauses, 164, `v0.1 规范条款数应保持 164，实际 ${clauses}`);

    const v02 = norm(read(SPEC_V02));
    assert.ok(v02.includes('SPEC-VERSION: 0.2'), 'v0.2 规范 SPEC-VERSION 应保持 0.2');
    assert.ok(v02.includes('RELEASED: 2026-12-31'), 'v0.2 规范 RELEASED 应保持 2026-12-31');
    const embedded01 = sliceVerbatim(v02, BEGIN_V01, END_V01);
    assert.strictEqual(embedded01, v01, 'v0.2 卷 B 应仍与 v0.1 规范全文逐字相等');

    const rn02 = read(RN_V02);
    assert.ok(rn02.includes('0.2 规范版本**内部发布') && rn02.includes('不是正式发布') && rn02.includes('78/78'), 'RELEASE-NOTES-v0.2 口径应未改');
    assert.ok(fs.existsSync(path.join(ROOT, RN_V01)), 'RELEASE-NOTES-v0.1 应在位');

    for (const rel of [
      'examples/buy-item/system.chalk', 'examples-v0.2/battle/system.chalk',
      'tests/run.js', 'tests-v0.2/run.js', 'tests-v0.2/t35-release.js',
      'tests-v0.3/run.js', 'tests-v0.3/t40-fieldblock.js', 'tests-v0.3/t41-release.js',
      'docs/spec/CHALK-SPEC-v0.1.md', 'docs/spec/CHALK-SPEC-v0.2.md',
      'scripts/demo-boundary-02.js', 'scripts/package-release.js',
    ]) {
      assert.ok(fs.existsSync(path.join(ROOT, rel)), `冻结面/套件文件应在位: ${rel}`);
    }
    // 0.2 发布物料清单未混入 0.3 文档（0.2 发布包仍只列 0.2 规范与说明）
    const pack = read('scripts/package-release.js');
    assert.ok(pack.includes("'docs/spec/CHALK-SPEC-v0.2.md'") && !pack.includes('CHALK-SPEC-v0.3.md'), 'package-release 清单应保持 0.2 物料（不含 0.3 规范）');
  });

  // ---------- T-41-06 Gate R4 证据 ----------
  t('T-41-06/evidence-gate-r4', 'Gate R4 证据：summary.gateR4 全达成 + 14 §8.1 全勾 + 路线图达成判定 + 证据文件在位', () => {
    const summaryPath = path.join(ROOT, R4_DIR, 'rm42-summary.json');
    const summary = JSON.parse(read(`${R4_DIR}/rm42-summary.json`));
    assert.ok(fs.statSync(summaryPath).size > 200, 'rm42-summary.json 应有实质内容');
    assert.ok(summary.gateR4 && /达成/.test(summary.gateR4.status || ''), 'summary.gateR4 应记达成');
    assert.ok(Array.isArray(summary.gateR4.criteria) && summary.gateR4.criteria.length >= 5, 'summary.gateR4 应有 ≥5 条判据');
    assert.ok(summary.gateR4.criteria.every((c) => c.met === true), 'summary.gateR4 判据应全部 met=true');
    const names = summary.gateR4.criteria.map((c) => c.name).join('|');
    for (const need of ['新规范条款', '新测试', '全量回归', '成本对照', '其余项决策记录']) {
      assert.ok(names.includes(need), `summary.gateR4 判据应含「${need}」`);
    }
    assert.ok(summary.release && summary.release.spec === SPEC_V03, 'summary.release.spec 应指向 v0.3 规范');
    assert.ok(summary.release.releaseNotes === RN_V03, 'summary.release.releaseNotes 应指向 v0.3 发布说明');
    assert.strictEqual(summary.release.baseSpecVerbatimEqual, true, 'summary.release.baseSpecVerbatimEqual 应为 true');
    assert.ok(summary.release.releaseSuite && summary.release.releaseSuite.id === 'T-41', 'summary.release.releaseSuite 应记 T-41');
    assert.strictEqual(summary.release.releaseSuite.total, 6, 'T-41 应有 6 用例');
    assert.strictEqual(summary.release.releaseSuite.failed, 0, 'T-41 failed 应为 0');
    assert.ok(Array.isArray(summary.followUps) && summary.followUps.length > 0, 'summary.followUps 应列出非 Gate 后续项');

    for (const rel of [`${R4_DIR}/rm42-landing-map.md`, `${R4_DIR}/rm42-v03-suite.txt`, `${R4_DIR}/rm42-reg-v01.txt`, `${R4_DIR}/rm42-reg-v02.txt`]) {
      const abs = path.join(ROOT, rel);
      assert.ok(fs.existsSync(abs), `证据文件应在位: ${rel}`);
      if (!rel.endsWith('rm42-v03-suite.txt')) {
        assert.ok(fs.statSync(abs).size > 200, `证据文件应有实质内容: ${rel}`);
      }
    }
    const map = read(`${R4_DIR}/rm42-landing-map.md`);
    assert.ok(map.includes('T-41') && map.includes('Gate R4'), 'rm42-landing-map 应含 T-41 与 Gate R4 落地');
    const r4Readme = read(`${R4_DIR}/README.md`);
    assert.ok(r4Readme.includes('Gate R4 达成'), 'data/r4/README 应记 Gate R4 达成');

    const charter = norm(read('docs/0.2/14-R4-METAPROG-CHARTER.md'));
    const a8 = charter.slice(charter.indexOf('### 8.1'), charter.indexOf('### 8.2'));
    assert.ok(!/^\s*- \[ \]/m.test(a8), '14 §8.1 收口检查单应全部勾选（不应残留未勾选项）');
    const checked = (a8.match(/^\s*- \[x\]/gm) || []).length;
    assert.ok(checked >= 8, `14 §8.1 应有 ≥8 项已勾选，实际 ${checked}`);

    const draft = read('docs/0.2/15-SPEC-0.3-S08-DRAFT.md');
    assert.ok(draft.includes('**R4-5**（✅ 2026-12-31）'), '15 §10 应标 R4-5 完成');

    const roadmap = read('docs/0.2/10-ROADMAP.md');
    assert.ok(roadmap.includes('Gate R4 达成判定'), '10-ROADMAP 应有 Gate R4 达成判定');
    for (const c of ['① 新规范条款', '② 新测试', '③ 全量回归', '④ 成本对照', '⑤ 其余项决策记录']) {
      assert.ok(roadmap.includes(c), `Gate R4 达成判定应含判据 ${c}`);
    }
  });

  return results;
}

module.exports = { run };
