'use strict';
/**
 * 计算时间轴：build/timeline.json
 *  - 每个 beat 的实际时长 = lead + 旁白音频时长 + tail
 *  - 若总长 < 目标（1200s），把差额均匀加到 pad=true 的 beat 的停顿（上限 +2.0s）
 *  - 若总长 > 目标 + 8s，按比例压缩 tail（不低于 0.25s）
 */
const fs = require('fs');
const path = require('path');
const { BUILD, probeDuration, captionLines } = require('./util');
const script = require('../script');

function build() {
  const beats = script.beats.map(b => {
    const audioFile = path.join(BUILD, 'audio', b.id + '.mp3');
    let d = 0;
    if (fs.existsSync(audioFile)) d = probeDuration(audioFile);
    if (!d) d = b.narr ? 6.0 : 3.0;
    return { ...b, audioDur: d, lead: b.lead == null ? 0.5 : b.lead, tail: b.tail == null ? 1.0 : b.tail };
  });

  const sum = (arr, k) => arr.reduce((a, b) => a + b[k], 0);
  const target = script.meta.targetSeconds || 1200;
  let total = sum(beats, 'lead') + sum(beats, 'audioDur') + sum(beats, 'tail');

  let adjust = 0;
  if (total < target) {
    const pads = beats.filter(b => b.pad);
    const add = Math.min((target - total) / pads.length, 2.0);
    pads.forEach(b => { b.tail += add; });
    adjust = add;
    total = sum(beats, 'lead') + sum(beats, 'audioDur') + sum(beats, 'tail');
    if (total < target) {
      const last = beats[beats.length - 1];
      last.tail += target - total;
      total = target;
    }
  } else if (total > target + 8) {
    const over = total - target;
    const tails = beats.reduce((a, b) => a + Math.max(0, b.tail - 0.25), 0) || 1;
    beats.forEach(b => { const room = Math.max(0, b.tail - 0.25); b.tail -= room * Math.min(1, over / tails); });
    total = sum(beats, 'lead') + sum(beats, 'audioDur') + sum(beats, 'tail');
  }

  let t = 0;
  const out = [];
  for (const b of beats) {
    const start = t;
    const narrStart = start + b.lead;
    const narrEnd = narrStart + b.audioDur;
    const end = narrEnd + b.tail;
    const caps = captionLines(b.narr, narrStart, narrEnd);
    out.push({
      id: b.id, ch: b.ch, scene: b.scene, p: b.p || {}, narr: b.narr, shot: b.shot || '',
      lead: b.lead, tail: b.tail, audioDur: b.audioDur,
      start, narrStart, narrEnd, end, dur: end - start, caps,
    });
    t = end;
  }

  const chapters = script.chapters.map(c => {
    const bs = out.filter(b => b.ch === c.id);
    return { ...c, start: bs[0].start, end: bs[bs.length - 1].end, beats: bs.map(b => b.id) };
  });

  const timeline = { meta: { ...script.meta, total, adjust }, chapters, beats: out };
  fs.mkdirSync(BUILD, { recursive: true });
  fs.writeFileSync(path.join(BUILD, 'timeline.json'), JSON.stringify(timeline, null, 1));
  return timeline;
}

if (require.main === module) {
  const tl = build();
  console.log('total', tl.meta.total.toFixed(2), 's =', Math.floor(tl.meta.total / 60) + ':' + String(Math.round(tl.meta.total % 60)).padStart(2, '0'),
    '| beats', tl.beats.length, '| pad add', tl.meta.adjust.toFixed(2));
  for (const c of tl.chapters) console.log(' ', c.no, c.title, (c.start.toFixed(1) + '–' + c.end.toFixed(1)));
}
module.exports = { build };
