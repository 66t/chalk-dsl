# -*- coding: utf-8 -*-
"""为 script.js 中每个 beat 合成中文旁白（edge-tts，在线），输出 build/audio/<id>.mp3。

用法：
    python video/tts.py            # 只补缺失的
    python video/tts.py --force    # 全部重合成
"""
import asyncio
import json
import os
import subprocess
import sys
import subprocess as sp

import edge_tts

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'build', 'audio')
VOICE = os.environ.get('CHALK_TTS_VOICE', 'zh-CN-YunyangNeural')
RATE = os.environ.get('CHALK_TTS_RATE', '+4%')
PITCH = os.environ.get('CHALK_TTS_PITCH', '-2Hz')
FFMPEG = os.environ.get(
    'CHALK_FFMPEG',
    r'C:\Users\pc\AppData\Local\Programs\Python\Python312\Lib\site-packages\imageio_ffmpeg\binaries\ffmpeg-win-x86_64-v9.0.2.exe',
)


def load_beats():
    js = "console.log(JSON.stringify(require('./script.js').beats.map(b=>({id:b.id,narr:b.narr}))))"
    out = sp.check_output(['node', '-e', js], cwd=HERE, shell=False)
    return json.loads(out.decode('utf-8'))


async def synth(beat, force, sem):
    path = os.path.join(OUT, beat['id'] + '.mp3')
    if os.path.exists(path) and os.path.getsize(path) > 500 and not force:
        return
    text = beat['narr'].strip()
    if not text:
        return
    async with sem:
        for attempt in range(4):
            try:
                comm = edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH)
                await comm.save(path)
                if os.path.getsize(path) > 500:
                    print('  ok', beat['id'], os.path.getsize(path), flush=True)
                    return
            except Exception as e:  # noqa
                print('  retry', beat['id'], attempt, repr(e)[:120], flush=True)
                await asyncio.sleep(1.5 + attempt * 2)
        raise RuntimeError('tts failed: ' + beat['id'])


async def main():
    os.makedirs(OUT, exist_ok=True)
    force = '--force' in sys.argv
    beats = load_beats()
    sem = asyncio.Semaphore(4)
    todo = [b for b in beats if b['narr'].strip()]
    print('voice=%s rate=%s beats=%d' % (VOICE, RATE, len(todo)), flush=True)
    await asyncio.gather(*[synth(b, force, sem) for b in todo])
    print('TTS done', flush=True)


if __name__ == '__main__':
    asyncio.run(main())
