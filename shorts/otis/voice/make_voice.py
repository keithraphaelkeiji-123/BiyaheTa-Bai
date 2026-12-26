# The Man Who Cut His Own Elevator Rope: Normal Adam (Kokoro am_adam) reads script.txt line by line; writes voice.wav + segments.json.
import json, subprocess, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
P = "/tmp/claude-0/s/843995536272/scratchpad/kokoro/"
k = Kokoro(P + "kokoro-v1.0.onnx", P + "voices-v1.0.bin")
A = k.get_voice_style("am_adam"); SR = 24000; SPEED = 1.22  # rule 32: about 3.7 words a second
out, segs, t = [], [], 0.0
for text in [l.strip() for l in open("script.txt") if l.strip()]:
    say = text
    for a_, b_ in {"1850s": "eighteen fifties", "1854": "eighteen fifty-four", "1857": "eighteen fifty-seven", "Elisha": "Eelysha"}.items(): say = say.replace(a_, b_)
    a, sr = k.create(say, voice=A, speed=SPEED, lang="en-us")
    on = np.where(np.abs(a) > 0.01)[0]; a = a[max(0, on[0] - 240):on[-1] + 1200]
    sf.write("/tmp/l.wav", a, sr)
    subprocess.run(["ffmpeg","-v","error","-y","-i","/tmp/l.wav","-af","loudnorm=I=-16:TP=-2:LRA=11","-ar",str(SR),"-ac","1","/tmp/o.wav"], check=True)
    b, _ = sf.read("/tmp/o.wav", dtype="float32")
    segs.append({"text": text, "start": round(t, 3), "end": round(t + len(b)/SR, 3)})
    gap = 0.85 if text.startswith("He climbed") else 0.32 if text.startswith(("The platform", "Then he did")) else 0.18
    out += [b, np.zeros(int(SR*gap), np.float32)]; t += len(b)/SR + gap
sf.write("voice/voice.wav", np.concatenate(out), SR)
json.dump(segs, open("voice/segments.json", "w"), indent=0)
n = sum(len(s['text'].split()) for s in segs); print(f"{t:.1f} s, {len(segs)} lines, {n} words, {n/t:.2f} w/s")
