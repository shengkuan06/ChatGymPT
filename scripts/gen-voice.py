"""Generate the fallback narration MP3s that src/session/voice.ts plays when a device has no voice for the language.

Usage: pip install edge-tts && python scripts/gen-voice.py [lang ...]
Sends only the app's fixed sentences (no user data) to Microsoft's online TTS. Re-run after changing a spoken string.
File names: cue.<id> -> <id>.mp3, everything else -> <full key>.mp3 (same rule as speak()/speakKey()).
"""
import asyncio, json, sys
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
VOICES = {'ms': 'ms-MY-YasminNeural', 'zh': 'zh-CN-XiaoxiaoNeural', 'ta': 'ta-MY-KaniNeural'}
RATE = '-10%'  # matches RATE 0.9 in voice.ts
# Keys passed to speakKey(); src/session/voice-files.test.ts fails if one is missing here.
SPOKEN = [
    'session.breathe', 'session.sit_still', 'session.well_done', 'session.intro_hint', 'session.step_back', 'rest.hint', 'fall.ask',
    'ob.welcome.body', 'ob.language.q', 'ob.name.q', 'ob.age.q', 'ob.mobility.q', 'ob.pain.q', 'ob.activity.q',
    'ob.usual.q', 'ob.duration.q', 'ob.equipment.q', 'ob.fall.q', 'ob.health.q', 'ob.doctor.q', 'ob.schedule.q', 'ob.minutes.q',
    'ob.contact.q', 'ob.telegram.q', 'ob.consent.q', 'ob.camera.q', 'ob.plan.q',
]


async def gen(lang: str) -> None:
    strings = json.loads((ROOT / f'src/i18n/{lang}.json').read_text(encoding='utf-8'))
    out = ROOT / 'public/audio' / lang
    out.mkdir(parents=True, exist_ok=True)
    jobs = {k: k for k in SPOKEN} | {k: k[4:] for k in strings if k.startswith('cue.')}
    for key, name in jobs.items():
        await edge_tts.Communicate(strings[key], VOICES[lang], rate=RATE).save(str(out / f'{name}.mp3'))
    print(f'{lang}: {len(jobs)} files -> {out}')


if __name__ == '__main__':
    for lang in sys.argv[1:] or VOICES:
        asyncio.run(gen(lang))
