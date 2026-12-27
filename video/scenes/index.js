'use strict';
const path = require('path');
const fs = require('fs');
const { loadImageCached } = require('../kit');
const { ROOT } = require('../lib/util');

const REG = {};
const CHAPTERS = ['open', 'ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6', 'ch7'];
for (const ch of CHAPTERS) {
  const f = path.join(__dirname, ch + '.js');
  if (!fs.existsSync(f)) continue;
  const mod = require(f);
  for (const k of Object.keys(mod)) REG[ch + '.' + k] = mod[k];
}

const IMG = {
  wb01: path.join(ROOT, 'docs/screenshots/workbench-v1.0/01-workspace-objects.png'),
  wb02: path.join(ROOT, 'docs/screenshots/workbench-v1.0/02-query.png'),
  wb03: path.join(ROOT, 'docs/screenshots/workbench-v1.0/03-dryrun-unavailable.png'),
  wb04: path.join(ROOT, 'docs/screenshots/workbench-v1.0/04-confirm-dialog.png'),
  wb05: path.join(ROOT, 'docs/screenshots/workbench-v1.0/05-executed-diff.png'),
  wb06: path.join(ROOT, 'docs/screenshots/workbench-v1.0/06-explain-impact-prove.png'),
  wb07: path.join(ROOT, 'docs/screenshots/workbench-v1.0/07-save-verify-replay.png'),
  wb08: path.join(ROOT, 'docs/screenshots/workbench-v1.0/08-migrate.png'),
};

const images = {};
async function initImages() {
  for (const [k, f] of Object.entries(IMG)) {
    try { images[k] = await loadImageCached(f); } catch (e) { images[k] = null; }
  }
  return images;
}

module.exports = { REG, initImages, images, has: (n) => !!REG[n] };
