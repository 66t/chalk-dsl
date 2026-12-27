'use strict';
/**
 * 成片渲染：Canvas 2D 逐帧绘制 → 原始 RGBA 管道送 ffmpeg（libx264）→ 分段并发 → 拼接 → 混入音轨。
 *
 *   node build.js                     # 全片 → video/chalk-documentary-1080p.mp4（默认 4 段并发）
 *   node build.js --workers 6         # 指定并发段数
 *   node build.js --from 40 --to 80 --out build/test-clip.mp4 --no-audio
 *   node build.js --srt-only          # 只生成 SRT
 */
const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const { createCanvas } = require('@napi-rs/canvas');
const S = require('./kit');
const { build } = require('./lib/timeline');
const { makeRenderer } = require('./render');
const { initImages } = require('./scenes');
const { buildSrt } = require('./lib/srt');
const { FFMPEG, BUILD, VIDEO } = require('./lib/util');

function arg(name, def) {
  const i = process.argv.indexOf('--' + name);
  if (i < 0) return def;
  const v = process.argv[i + 1];
  return v == null || v.startsWith('--') ? true : v;
}

const FPS = Number(arg('fps', 30));
const W = S.W, H = S.H;
const FRAME_BYTES = W * H * 4;

async function renderShard(tl, images, f0, f1, outFile, label) {
  const draw = makeRenderer(tl, images);
  const canvas = createCanvas(W, H);
  const g = canvas.getContext('2d');
  const args = [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
    '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(arg('crf', 19)),
    '-pix_fmt', 'yuv420p', '-g', String(FPS * 2), '-keyint_min', String(FPS * 2), '-sc_threshold', '0',
    outFile,
  ];
  const ff = spawn(FFMPEG, args, { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) => {
    ff.on('close', (code) => (code === 0 ? res() : rej(new Error('ffmpeg exit ' + code + ' on ' + label))));
    ff.on('error', rej);
  });
  const t0 = Date.now();
  for (let f = f0; f < f1; f++) {
    draw(g, f / FPS);
    const buf = canvas.data();
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    const n = f - f0 + 1;
    if (n % (FPS * 60) === 0 || f === f1 - 1) {
      const el = (Date.now() - t0) / 1000;
      const rate = n / el;
      process.stderr.write(`[${label}] ${n}/${f1 - f0} 帧  ${rate.toFixed(1)} fps  ETA ${((f1 - f - 1) / rate).toFixed(0)}s\n`);
    }
  }
  ff.stdin.end();
  await done;
}

async function main() {
  const tl = build();
  const total = tl.meta.total;
  const totalFrames = Math.round(total * FPS);

  // —— 仅 SRT
  const srtPath = path.join(VIDEO, 'chalk-documentary.srt');
  if (arg('srt-only', false)) {
    fs.writeFileSync(srtPath, buildSrt(tl));
    console.log('srt written:', srtPath);
    return;
  }

  // —— worker 模式（内部使用）
  if (arg('shard', null)) {
    const [i, n, f0, f1, out] = String(arg('shard', '')).split(',');
    const images = await initImages();
    await renderShard(tl, images, Number(f0), Number(f1), out, `seg${i}/${n}`);
    return;
  }

  const tStart = Date.now();
  const from = Number(arg('from', 0));
  const to = Number(arg('to', total));
  const fA = Math.round(from * FPS), fB = Math.min(totalFrames, Math.round(to * FPS));
  const outFinal = path.resolve(String(arg('out', path.join(VIDEO, 'chalk-documentary-1080p.mp4'))));
  const noAudio = !!arg('no-audio', false);
  fs.mkdirSync(BUILD, { recursive: true });

  // SRT 顺手写出
  fs.writeFileSync(srtPath, buildSrt(tl));

  const segDir = path.join(BUILD, 'segments');
  fs.mkdirSync(segDir, { recursive: true });
  const workers = Math.max(1, Math.min(Number(arg('workers', 4)), 8, Math.ceil((fB - fA) / (FPS * 20)) || 1));
  const segs = [];
  for (let i = 0; i < workers; i++) {
    const s = fA + Math.floor(((fB - fA) * i) / workers);
    const e = fA + Math.floor(((fB - fA) * (i + 1)) / workers);
    if (e > s) segs.push({ i, f0: s, f1: e, file: path.join(segDir, `seg-${String(i).padStart(2, '0')}.mp4`) });
  }
  console.log(`render ${fB - fA} frames (${((fB - fA) / FPS).toFixed(1)}s) in ${segs.length} shard(s) → ${outFinal}`);

  await Promise.all(segs.map((sg) => new Promise((res, rej) => {
    const p = spawn(process.execPath, [__filename, '--shard', `${sg.i},${segs.length},${sg.f0},${sg.f1},${sg.file}`,
      '--crf', String(arg('crf', 19))], { stdio: ['ignore', 'inherit', 'inherit'] });
    p.on('close', (code) => (code === 0 ? res() : rej(new Error(`shard ${sg.i} failed (${code})`))));
    p.on('error', rej);
  })));

  // 拼接
  const listFile = path.join(segDir, 'concat.txt');
  fs.writeFileSync(listFile, segs.map((sg) => `file '${sg.file.replace(/\\/g, '/')}'`).join('\n') + '\n');
  const videoOnly = path.join(segDir, 'video-only.mp4');
  let r = spawnSync(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', '-movflags', '+faststart', videoOnly], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('concat failed');

  if (noAudio) {
    fs.copyFileSync(videoOnly, outFinal);
  } else {
    const wav = path.join(BUILD, 'audio', 'final_audio.wav');
    const dur = ((fB - fA) / FPS).toFixed(3);
    r = spawnSync(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error',
      '-i', videoOnly, '-ss', String(from), '-t', dur, '-i', wav,
      '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
      '-t', dur, '-movflags', '+faststart', outFinal], { stdio: 'inherit' });
    if (r.status !== 0) throw new Error('audio mux failed');
  }
  const mb = (fs.statSync(outFinal).size / 1048576).toFixed(1);
  console.log(`done in ${((Date.now() - tStart) / 1000).toFixed(0)}s → ${outFinal} (${mb} MB)`);
}

main().catch((e) => { console.error(e); process.exit(1); });
