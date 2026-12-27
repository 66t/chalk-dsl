'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const VIDEO = path.join(ROOT, 'video');
const BUILD = path.join(VIDEO, 'build');
const FFMPEG = process.env.CHALK_FFMPEG || 'C:/Users/pc/AppData/Local/Programs/Python/Python312/Lib/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v9.0.2.exe';

function probeDuration(file) {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-i', file], { encoding: 'utf8' });
  const s = String(r.stderr || '');
  const m = s.match(/Duration: (\d+):(\d+):([\d.]+)/);
  if (!m) return 0;
  return (+m[1]) * 3600 + (+m[2]) * 60 + parseFloat(m[3]);
}

function fmtTime(sec, withMs) {
  sec = Math.max(0, sec);
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const base = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  if (!withMs) return base;
  const ms = Math.round((sec - Math.floor(sec)) * 1000);
  return base + '.' + String(ms).padStart(3, '0');
}

function srtTime(sec) {
  sec = Math.max(0, sec);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  const ms = Math.round((sec - Math.floor(sec)) * 1000);
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + ',' + String(ms).padStart(3, '0');
}

// 把一段旁白切成适合字幕的短行（≤ 26 个全角字符左右），并返回 [{text, start, end}]
function captionLines(narr, t0, t1) {
  const text = String(narr || '').trim();
  if (!text) return [];
  const raw = [];
  let buf = '';
  for (const ch of text) {
    buf += ch;
    if ('。？！；'.includes(ch)) { raw.push(buf); buf = ''; }
  }
  if (buf.trim()) raw.push(buf);
  // 过长的句子按逗号再切
  const parts = [];
  for (const s of raw) {
    const segs = s.split(/(?<=[，、：])/);
    let cur = '';
    for (const seg of segs) {
      if ((cur + seg).length > 26 && cur) { parts.push(cur); cur = seg; }
      else cur += seg;
    }
    if (cur) parts.push(cur);
  }
  const totalChars = parts.reduce((a, s) => a + s.length, 0) || 1;
  let t = t0;
  const span = t1 - t0;
  return parts.map(s => {
    const d = span * (s.length / totalChars);
    const o = { text: s.replace(/[，。；、：]$/, ''), start: t, end: t + d };
    t += d;
    return o;
  });
}

module.exports = { ROOT, VIDEO, BUILD, FFMPEG, probeDuration, fmtTime, srtTime, captionLines };
