'use strict';
/**
 * 帧绘制器：给定全局时间 gt，把对应的 scene 画进 ctx。
 *  - 背景 / 场景内容由 scene 自己画（大多先调 kit.bg）
 *  - 统一叠加：chrome（页眉/页脚/进度）、caption（字幕）、章节转场、片头片尾黑场
 */
const S = require('./kit');
const { REG } = require('./scenes');

function findBeat(tl, gt) {
  const bs = tl.beats;
  for (let i = 0; i < bs.length; i++) if (gt >= bs[i].start && gt < bs[i].end) return bs[i];
  return bs[bs.length - 1];
}

function makeRenderer(tl, images) {
  return function drawFrame(g, gt) {
    const beat = findBeat(tl, gt);
    const local = gt - beat.start;
    const fn = REG[beat.scene];
    g.save();
    if (fn) {
      try {
        fn(g, local, beat.dur, beat.p || {}, { gt, beat, tl, images });
      } catch (e) {
        g.fillStyle = '#0a0e15'; g.fillRect(0, 0, S.W, S.H);
        S.txt(g, 'SCENE ERROR: ' + beat.scene, 100, 200, { size: 36, color: S.C.red });
        S.txt(g, String(e && e.stack || e).split('\n').slice(0, 4).join('  |  '), 100, 250, { size: 20, color: S.C.ink2, maxW: 1700 });
      }
    } else {
      g.fillStyle = '#0a0e15'; g.fillRect(0, 0, S.W, S.H);
      S.txt(g, 'missing scene: ' + beat.scene, 100, 200, { size: 36, color: S.C.gold });
    }
    g.restore();

    // 证据 / 引用标签（右下）不额外绘制；统一 chrome + 字幕
    S.chrome(g, { tl, beat, gt });
    S.caption(g, beat, local);

    // 章节转场
    const ch = tl.chapters.find(c => c.id === beat.ch) || tl.chapters[0];
    S.transition(g, gt, ch.start, ch.end);

    // 片头片尾
    if (gt < 0.7) { g.save(); g.fillStyle = `rgba(4,6,9,${1 - S.seg(gt, 0, 0.7)})`; g.fillRect(0, 0, S.W, S.H); g.restore(); }
    const rest = tl.meta.total - gt;
    if (rest < 1.2) { g.save(); g.fillStyle = `rgba(4,6,9,${1 - S.seg(rest, 0, 1.2)})`; g.fillRect(0, 0, S.W, S.H); g.restore(); }
  };
}

module.exports = { makeRenderer, findBeat };
