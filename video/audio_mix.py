# -*- coding: utf-8 -*-
"""合成成片音轨：旁白（按时间轴铺放）+ 程序化环境配乐 → build/audio/final_audio.wav（48k 立体声）

用法：python video/audio_mix.py
"""
import json
import math
import os
import subprocess
import sys
import wave

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
BUILD = os.path.join(HERE, 'build')
AUDIO = os.path.join(BUILD, 'audio')
FFMPEG = os.environ.get(
    'CHALK_FFMPEG',
    r'C:\Users\pc\AppData\Local\Programs\Python\Python312\Lib\site-packages\imageio_ffmpeg\binaries\ffmpeg-win-x86_64-v9.0.2.exe',
)
SR = 24000


def decode(path):
    """mp3 → numpy float32 mono @24k"""
    p = subprocess.run([FFMPEG, '-v', 'error', '-i', path, '-f', 's16le', '-ac', '1', '-ar', str(SR), '-'],
                       stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if p.returncode != 0:
        raise RuntimeError('decode failed: ' + path + ' ' + p.stderr.decode('utf-8', 'ignore')[:200])
    return np.frombuffer(p.stdout, dtype=np.int16).astype(np.float32) / 32768.0


def build_narration(tl):
    total = int(math.ceil(tl['meta']['total'] * SR)) + SR
    buf = np.zeros(total, dtype=np.float32)
    for b in tl['beats']:
        f = os.path.join(AUDIO, b['id'] + '.mp3')
        if not os.path.exists(f) or not b['narr'].strip():
            continue
        x = decode(f)
        s = int(round(b['narrStart'] * SR))
        e = min(total, s + len(x))
        buf[s:e] += x[:e - s]
    np.clip(buf, -1, 1, out=buf)
    out = os.path.join(AUDIO, 'narration.wav')
    with wave.open(out, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((buf * 32767.0).astype(np.int16).tobytes())
    print('narration.wav', round(len(buf) / SR, 2), 's')
    return out


# ------------------------------------------------------------------ 环境配乐

CHORDS = [
    # (bass, [voices]) —— D 小调色彩，克制、沉稳
    (73.42, [146.83, 174.61, 220.00, 329.63]),   # Dm(add9)
    (58.27, [116.54, 146.83, 174.61, 220.00]),   # Bbmaj7
    (87.31, [130.81, 174.61, 220.00, 392.00]),   # Fmaj9
    (65.41, [130.81, 164.81, 196.00, 293.66]),   # Cadd9
]
SEG = 12.0  # 每个和弦 12 秒


def chord_at(t):
    return CHORDS[int(t // SEG) % len(CHORDS)]


def synth_music(total_s, out_path):
    total = int(total_s * SR)
    block = SR * 4  # 4 秒一块
    wet = np.zeros(0, dtype=np.float32)
    rng = np.random.default_rng(20261227)
    # 预生成"空气感"噪声：白噪声 → 500 点滑动平均（低通）→ 去直流
    noise = rng.standard_normal(total + SR + 1024).astype(np.float32)
    cs = np.cumsum(noise, dtype=np.float64)
    win = 600
    lp = (cs[win:] - cs[:-win]) / win
    lp = np.concatenate([np.zeros(win, dtype=np.float32), lp.astype(np.float32)])
    lp -= lp.mean()
    lp = (lp / (np.std(lp) + 1e-6)).astype(np.float32) * 0.55

    with wave.open(out_path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        for start in range(0, total, block):
            n = min(block, total - start)
            t = (np.arange(start, start + n, dtype=np.float64)) / SR
            L = np.zeros(n, dtype=np.float64)
            R = np.zeros(n, dtype=np.float64)
            # 三个相邻和弦叠加，做慢速交叉包络
            for k in (-1, 0, 1):
                tc = (np.floor(t / SEG) + k) * SEG + SEG / 2.0  # 该和弦段落中心
                dist = np.abs(t - tc)
                env = np.clip(1.0 - dist / (SEG * 0.85), 0.0, 1.0)
                env = env * env * (3 - 2 * env)  # smoothstep
                idx = (np.floor(t / SEG).astype(int) + k) % len(CHORDS)
                for ci in range(len(CHORDS)):
                    m = idx == ci
                    if not np.any(m):
                        continue
                    bass, voices = CHORDS[ci]
                    tt = t[m]
                    # 低音
                    L[m] += 0.20 * env[m] * np.sin(2 * np.pi * bass * tt) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.07 * tt))
                    R[m] += 0.20 * env[m] * np.sin(2 * np.pi * bass * tt + 0.2) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.07 * tt))
                    for vi, f in enumerate(voices):
                        amp = 0.055 / (1 + 0.25 * vi)
                        ph = vi * 1.7
                        trem = 0.75 + 0.25 * np.sin(2 * np.pi * (0.11 + 0.017 * vi) * tt + ph)
                        L[m] += amp * env[m] * trem * (np.sin(2 * np.pi * f * tt + ph) + 0.22 * np.sin(2 * np.pi * 2 * f * tt + ph * 0.5))
                        R[m] += amp * env[m] * trem * (np.sin(2 * np.pi * (f * 1.0025) * tt + ph + 0.6) + 0.22 * np.sin(2 * np.pi * 2 * f * 1.001 * tt + ph))
                    # 高处的微光
                    hi = voices[-1] * 2
                    L[m] += 0.012 * env[m] * (0.5 + 0.5 * np.sin(2 * np.pi * 0.19 * tt)) * np.sin(2 * np.pi * hi * tt)
                    R[m] += 0.012 * env[m] * (0.5 + 0.5 * np.sin(2 * np.pi * 0.17 * tt + 1.0)) * np.sin(2 * np.pi * hi * 1.004 * tt)
            L += 0.05 * lp[start:start + n]
            R += 0.05 * lp[start + 1:start + 1 + n] if start + 1 + n <= len(lp) else 0.05 * lp[start:start + n]
            # 全局淡入淡出
            g = np.minimum(1.0, t / 6.0) * np.clip((total_s - t) / 8.0, 0.0, 1.0)
            L *= g; R *= g
            stereo = np.empty(n * 2, dtype=np.float32)
            stereo[0::2] = np.clip(L, -1, 1) * 0.9
            stereo[1::2] = np.clip(R, -1, 1) * 0.9
            w.writeframes((stereo * 32767.0).astype(np.int16).tobytes())
    print('music.wav', round(total_s, 2), 's')


def final_mix(total):
    music = os.path.join(AUDIO, 'music.wav')
    narr = os.path.join(AUDIO, 'narration.wav')
    out = os.path.join(AUDIO, 'final_audio.wav')
    fc = (
        '[0:a]aresample=48000,pan=stereo|c0=c0|c1=c0,highpass=f=70,alimiter=limit=0.95[n];'
        '[1:a]aresample=48000,volume=0.34,alimiter=limit=0.9[m];'
        '[n][m]amix=inputs=2:duration=first:normalize=0,atrim=0:%.3f,afade=t=out:st=%.3f:d=1.2[a]'
    ) % (total, total - 1.2)
    cmd = [FFMPEG, '-y', '-v', 'error', '-i', narr, '-i', music, '-filter_complex', fc,
           '-map', '[a]', '-ar', '48000', '-ac', '2', out]
    subprocess.run(cmd, check=True)
    print('final_audio.wav ok')


if __name__ == '__main__':
    tl = json.load(open(os.path.join(BUILD, 'timeline.json'), encoding='utf-8'))
    total = tl['meta']['total']
    build_narration(tl)
    synth_music(total, os.path.join(AUDIO, 'music.wav'))
    final_mix(total)
