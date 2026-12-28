'use strict';

// 从 ROUND_0002/roles/*.json 生成带证据编号的技术版 22 角色访谈。
// 运行：node PROJECT_REVIEW/ADVERSARIAL_EVALUATION/rounds/ROUND_0002/tools/build-dialogues.js
// 输出：PROJECT_REVIEW/ADVERSARIAL_EVALUATION/rounds/ROUND_0002/22_ROLE_DIALOGUES_TECHNICAL.md
// 注意：面向项目负责人的大白话版是 22_ROLE_DIALOGUES.md，由人工改写，不由本脚本覆盖。

const fs = require('fs');
const path = require('path');

const ROUND_DIR = path.resolve(__dirname, '..');
const ROLES_DIR = path.join(ROUND_DIR, 'roles');
const OUT = path.join(ROUND_DIR, '22_ROLE_DIALOGUES_TECHNICAL.md');

const ORDER = [
  'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7',
  'U1', 'U2', 'U3', 'U4', 'U5', 'U6', 'U7',
  'D1', 'D2', 'D3', 'D4',
  'V1', 'V2', 'V3', 'V4'
];

const VERDICT = {
  A: 'A — 明显优势',
  B: 'B — 特定场景有价值',
  C: 'C — 理论路线可能成立，产品价值未证实',
  D: 'D — 当前目标场景传统方案更好',
  E: 'E — 核心方向需要重新审视',
  INSUFFICIENT: '证据不足'
};

const ROLE_NAMES = {
  A1: '传统游戏开发者', A2: '程序语言研究者', A3: '企业软件工程师', A4: '独立游戏开发者',
  A5: '技术负责人', A6: 'AI 编程实践者', A7: '项目经济性评估者',
  U1: '传统工具依赖者', U2: '低技术理解能力策划', U3: '急躁型独立开发者',
  U4: '完美主义系统设计师', U5: '容易受意见影响的使用者', U6: '挫败型初学者',
  U7: '交付导向的工作室策划',
  D1: '项目负责人', D2: '规则语言研究者', D3: '技术架构师', D4: '产品体验负责人',
  V1: '实验设计者', V2: '实验执行者', V3: '证据审查者', V4: '最终裁决者'
};

const SEVERITY = {
  critical: '严重',
  high: '高',
  medium: '中',
  low: '低'
};

const KIND = {
  fact: '事实主张',
  inference: '推断',
  assumption: '假设'
};

// 角色证据中的链接原本以仓库根为基准；把链接重基到本访谈文件的位置。
const REPO_PREFIX = '../../../../';
function rebaseLinks(value) {
  return String(value).replace(/\[([^\]]+)\]\((?:<([^>]+)>|([^)]+))\)/g, (m, label, angle, plain) => {
    const url = angle || plain;
    if (!url || /^(https?:|mailto:|#)/.test(url) || url.startsWith(REPO_PREFIX)) return m;
    return `[${label}](<${REPO_PREFIX}${url.replace(/^\/+/, '')}>)`;
  });
}

function load() {
  return ORDER.map(id => {
    const file = path.join(ROLES_DIR, id + '.json');
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  });
}

function renderRole(o) {
  const lines = [];
  lines.push(`## ${o.role} · ${ROLE_NAMES[o.role] || o.role} · ${o.camp} · ${o.verdict} / ${o.confidence}`);
  lines.push('');
  lines.push(`> **角色定位**：${o.role}「${ROLE_NAMES[o.role] || o.role}」（${o.camp}）。`);
  lines.push('');

  lines.push('**主持人：** 请先用一句话给出你此刻对项目的判断。');
  lines.push('');
  lines.push(`**${o.role}：** ${rebaseLinks(o.headline)}`);
  lines.push('');
  lines.push(`- 裁决：**${VERDICT[o.verdict] || o.verdict}**`);
  lines.push(`- 置信度：**${o.confidence}**`);
  lines.push('');

  lines.push('**主持人：** 你为什么这样判断？请说清事实、推断与你的证据边界。');
  lines.push('');
  lines.push(`**${o.role}：** 以下是我最想让项目方看到的 ${o.findings.length} 条发现：`);
  lines.push('');
  o.findings.forEach((f, i) => {
    lines.push(`${i + 1}. **${rebaseLinks(f.claim)}**`);
    lines.push(`   - 证据：${rebaseLinks(f.evidence)}`);
    lines.push(`   - 类型：${KIND[f.kind] || f.kind}；严重度：${SEVERITY[f.severity] || f.severity}`);
  });
  lines.push('');

  lines.push('**主持人：** 你自己这个结论的最强反方论点是什么？');
  lines.push('');
  lines.push(`**${o.role}：** ${rebaseLinks(o.strongest_counterpoint)}`);
  lines.push('');

  lines.push('**主持人：** 什么证据会改变你的判断？');
  lines.push('');
  lines.push(`**${o.role}：** ${rebaseLinks(o.what_would_change)}`);
  lines.push('');

  lines.push('**主持人：** 你希望项目下一步做什么？');
  lines.push('');
  lines.push(`**${o.role}：** ${rebaseLinks(o.next_action)}`);
  lines.push('');
  lines.push('---');
  lines.push('');
  return lines.join('\n');
}

function main() {
  const roles = load();
  const lines = [];
  lines.push('# ROUND_0002 · 22 角色访谈整理');
  lines.push('');
  lines.push('> 日期：2026-12-28');
  lines.push('> 来源：[roles/](roles/) 下 22 份 JSON 的最终结构化评价。');
  lines.push('> 性质：按角色最终结果重排的可读访谈，**不是逐字原始聊天记录，也不包含工具轨迹或内部思考**。');
  lines.push('> 独立性：22 个角色在同一底层模型上独立上下文运行，没有互相看到对方的本轮结果；不是 22 个独立人类专家。');
  lines.push('> 后续：[V2/V3 复核](verification/)；[V4 正式裁决](V4_FORMAL.md)。');
  lines.push('> 链接：证据中的仓库路径已重基到本文件位置，便于点击；原始 JSON 仍保留原路径。');
  lines.push('');
  lines.push('## 立场分布');
  lines.push('');
  lines.push('| 裁决 | 数量 | 角色 |');
  lines.push('|---|---:|---|');
  lines.push('| C — 理论路线可能成立，产品价值未证实 | 14 | A2、A3、A6、A7、U4、U7、D1、D2、D3、D4、V1、V2、V3、V4 |');
  lines.push('| D — 当前目标场景传统方案更好 | 8 | A1、A4、A5、U1、U2、U3、U5、U6 |');
  lines.push('| A / B / E | 0 | — |');
  lines.push('');
  lines.push('> C 与 D 不是事实表决，也不等同于“项目应停止”。D 多为“此刻采用/迁移不划算”的场景判断；没有角色选 E。');
  lines.push('');
  lines.push('## 名录');
  lines.push('');
  lines.push('| 角色 | 阵营 | 裁决/置信度 | 结论摘要 |');
  lines.push('|---|---|---|---|');
  for (const o of roles) {
    lines.push(`| ${o.role} ${ROLE_NAMES[o.role] || ''} | ${o.camp} | ${o.verdict} / ${o.confidence} | ${o.headline.replace(/\|/g, '\\|')} |`);
  }
  lines.push('');
  lines.push('---');
  lines.push('');
  for (const o of roles) lines.push(renderRole(o));
  lines.push('## 说明');
  lines.push('');
  lines.push('- 本文件由 `tools/build-dialogues.js` 从角色 JSON 生成，便于阅读；原始可核对记录仍是 `roles/*.json`。');
  lines.push('- 22 个角色没有互相辩论；V4 的跨角色正式裁决另行完成，见 `V4_FORMAL.md`。');
  lines.push('- 22 个角色均为 AI 模拟（SIM），不是真实用户或外部独立评审；真实用户证据仍为 0。');
  lines.push('');
  fs.writeFileSync(OUT, lines.join('\n'), 'utf8');
  console.log(`WROTE ${path.relative(process.cwd(), OUT)} (${roles.length} roles)`);
}

main();
