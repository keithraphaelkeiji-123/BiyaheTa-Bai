# The Gävle Goat: Plain Adam (Kokoro am_adam, speed 1.1) reads script.txt line by line; writes voice.wav + segments.json.
import json, subprocess, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
P = "/tmp/claude-0/s/843995536272/scratchpad/kokoro/"
k = Kokoro(P + "kokoro-v1.0.onnx", P + "voices-v1.0.bin")
A = k.get_voice_style("am_adam"); SR = 24000
out, segs, t = [], [], 0.0
for text in [l.strip() for l in open("script.txt") if l.strip()]:
    say = text
    for a_, b_ in {"1966":"nineteen sixty-six","1976":"nineteen seventy-six","2001":"two thousand and one","2005":"two thousand and five","2009":"two thousand and nine","2010":"twenty ten","2016":"twenty sixteen","2023":"twenty twenty-three","Gävle":"Yev-leh"}.items(): say = say.replace(a_, b_)
    a, sr = k.create(say, voice=A, speed=1.1, lang="en-us"); sf.write("/tmp/l.wav", a, sr)
    subprocess.run(["ffmpeg","-v","error","-y","-i","/tmp/l.wav","-af","loudnorm=I=-16:TP=-2:LRA=11","-ar",str(SR),"-ac","1","/tmp/o.wav"], check=True)
    b, _ = sf.read("/tmp/o.wav", dtype="float32")
    segs.append({"text": text, "start": round(t, 3), "end": round(t + len(b)/SR, 3)})
    gap = 0.5 if text.startswith(("Every Christmas","At midnight","So they kept","He got","In 2005","The city","In 2009","In 2010","In 2016","Then came","Until","In sixty")) else 0.28
    out += [b, np.zeros(int(SR*gap), np.float32)]; t += len(b)/SR + gap
sf.write("voice/voice.wav", np.concatenate(out), SR)
json.dump(segs, open("voice/segments.json", "w"), indent=0)
print(f"{t:.1f} s, {len(segs)} lines, {sum(len(s['text'].split()) for s in segs)} words")
