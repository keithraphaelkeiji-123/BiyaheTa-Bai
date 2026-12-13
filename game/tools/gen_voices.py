#!/usr/bin/env python3
"""Record the passenger voice lines with ElevenLabs and verify each clip.

Reads game/web/voice/lines.js, writes game/web/voice/<lang>/<kind><n>.mp3, then sends every clip to
ElevenLabs speech-to-text and checks that the detected language matches and the words come back.
Usage: python3 game/tools/gen_voices.py [lang ...]     (needs ELEVENLABS_API_KEY, or a proxy that adds it)
"""
import json, os, re, subprocess, sys, time, urllib.request, uuid, difflib

ROOT = os.path.join(os.path.dirname(__file__), '..', 'web', 'voice')
API = 'https://api.elevenlabs.io'
KEY = os.environ.get('ELEVENLABS_API_KEY', 'sk_proxy-injected')
MODEL = os.environ.get('BAI_TTS_MODEL', 'eleven_v3')
# Lively premade voices (multilingual). Two per gender so lines in one language vary.
VOICES = {'f': ['cgSgspJ2msm6clMCkdW9', 'XrExE9yKIg1WjnnlVkGX'],   # Jessica, Matilda
          'm': ['TX3LPaxmHKxFdv7VOQHJ', 'IKne3meq5aSn9XLyUdCD']}   # Liam, Charlie
# ISO 639-3 codes the speech-to-text model reports, per game language
ISO3 = {'en': 'eng', 'fil': 'fil', 'ceb': 'ceb', 'es': 'spa', 'pt': 'por', 'fr': 'fra', 'de': 'deu', 'it': 'ita',
        'id': 'ind', 'vi': 'vie', 'th': 'tha', 'ja': 'jpn', 'ko': 'kor', 'zh': 'cmn', 'hi': 'hin', 'ar': 'ara'}
TTS_LANG = {'fil': 'fil', 'ceb': 'ceb', 'zh': 'zh'}

def req(path, data=None, headers=None, raw=False):
    h = {'xi-api-key': KEY}; h.update(headers or {})
    r = urllib.request.Request(API + path, data=data, headers=h)
    with urllib.request.urlopen(r, timeout=120) as resp:
        b = resp.read()
    return b if raw else json.loads(b)

def tts(text, voice, lang):
    body = {'text': text, 'model_id': MODEL, 'language_code': TTS_LANG.get(lang, lang),
            'voice_settings': {'stability': 0.5, 'similarity_boost': 0.75, 'style': 0.4}}
    return req(f'/v1/text-to-speech/{voice}?output_format=mp3_44100_64', json.dumps(body).encode(),
               {'Content-Type': 'application/json'}, raw=True)

def stt(path):
    bnd = uuid.uuid4().hex
    with open(path, 'rb') as f: audio = f.read()
    body = (f'--{bnd}\r\nContent-Disposition: form-data; name="model_id"\r\n\r\nscribe_v1\r\n'
            f'--{bnd}\r\nContent-Disposition: form-data; name="file"; filename="a.mp3"\r\nContent-Type: audio/mpeg\r\n\r\n').encode() \
        + audio + f'\r\n--{bnd}--\r\n'.encode()
    return req('/v1/speech-to-text', body, {'Content-Type': f'multipart/form-data; boundary={bnd}'})

norm = lambda s: re.sub(r'[\W_]+', '', s.lower())

def main():
    js = os.path.join(ROOT, 'lines.js')
    lines = json.loads(subprocess.check_output(['node', '-e', 'global.window={};require(process.argv[1]);'
                                                'process.stdout.write(JSON.stringify(window.VOICE_LINES))', os.path.abspath(js)]))
    langs = sys.argv[1:] or list(lines)
    report, bad = [], 0
    for lang in langs:
        os.makedirs(os.path.join(ROOT, lang), exist_ok=True)
        for kind in ('hail', 'pay', 'thanks'):
            for i, (text, g) in enumerate(lines[lang][kind], 1):
                out = os.path.join(ROOT, lang, f'{kind}{i}.mp3')
                voice = VOICES[g][i % 2]
                for attempt in range(3):
                    try:
                        open(out, 'wb').write(tts(text, voice, lang)); break
                    except Exception as e:
                        print('  retry', lang, kind, i, e); time.sleep(3 * (attempt + 1))
                try:
                    r = stt(out)
                    heard, code, prob = r.get('text', ''), r.get('language_code', '?'), r.get('language_probability', 0)
                except Exception as e:
                    heard, code, prob = f'(stt failed: {e})', '?', 0
                sim = difflib.SequenceMatcher(None, norm(text), norm(heard)).ratio()
                ok = sim >= 0.6 and (code == ISO3[lang] or lang in ('fil', 'ceb'))
                bad += not ok
                row = f"{'OK ' if ok else 'BAD'} {lang:3} {kind}{i} lang={code}({prob:.2f}) match={sim:.2f} | {text} | heard: {heard}"
                print(row); report.append(row)
    open(os.path.join(ROOT, 'qa_report.txt'), 'w', encoding='utf-8').write('\n'.join(report) + '\n')
    print(f'{bad} clip(s) need a look')
    lj = os.path.join(ROOT, 'lines.js'); txt = open(lj, encoding='utf-8').read().replace('window.VOICE_CLIPS = false;', 'window.VOICE_CLIPS = true;')
    open(lj, 'w', encoding='utf-8').write(txt)

if __name__ == '__main__':
    main()
