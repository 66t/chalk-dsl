'use strict';
/** 生成 SRT 字幕（来自 timeline.json 的 beat.caps） */
function srtTime(sec) {
  const ms = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000), r = ms % 1000;
  const p = (n, l = 2) => String(n).padStart(l, '0');
  return `${p(h)}:${p(m)}:${p(s)},${p(r, 3)}`;
}

function buildSrt(tl) {
  const lines = [];
  let n = 1;
  for (const b of tl.beats) {
    for (const c of (b.caps || [])) {
      lines.push(String(n++));
      lines.push(`${srtTime(c.start)} --> ${srtTime(c.end)}`);
      lines.push(c.text);
      lines.push('');
    }
  }
  return lines.join('\n');
}

module.exports = { buildSrt, srtTime };
