'use strict';
/**
 * 渲染单帧静帧用于检查：
 *   node still.js c1-2                 # 每个 beat 在 60% 处各出一张
 *   node still.js c1-2 --at 0.3,0.8    # 指定进度（可多个）
 *   node still.js c1-2 --gt 52.5       # 指定全局时间
 * 输出：build/stills/<beat>@<frac>.png
 */
const fs = require('fs');
const path = require('path');
const { createCanvas } = require('@napi-rs/canvas');
const S = require('./kit');
const { build } = require('./lib/timeline');
const { makeRenderer } = require('./render');
const { initImages } = require('./scenes');

(async () => {
  const args = process.argv.slice(2);
  const tl = build();
  const images = await initImages();
  const draw = makeRenderer(tl, images);
  const canvas = createCanvas(S.W, S.H);
  const g = canvas.getContext('2d');
  const outDir = path.join(__dirname, 'build', 'stills');
  fs.mkdirSync(outDir, { recursive: true });

  let ats = [0.6];
  let gt = null;
  const ids = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--at') ats = args[++i].split(',').map(Number);
    else if (args[i] === '--gt') gt = Number(args[++i]);
    else ids.push(args[i]);
  }
  if (gt != null) {
    draw(g, gt);
    const f = path.join(outDir, 'gt-' + gt.toFixed(1) + '.png');
    fs.writeFileSync(f, canvas.toBuffer('image/png'));
    console.log('wrote', f);
    return;
  }
  const targets = ids.length ? tl.beats.filter(b => ids.includes(b.id)) : tl.beats;
  for (const b of targets) {
    for (const a of ats) {
      draw(g, b.start + b.dur * a);
      const f = path.join(outDir, `${b.id}@${a}.png`);
      fs.writeFileSync(f, canvas.toBuffer('image/png'));
      console.log('wrote', f);
    }
  }
})();
