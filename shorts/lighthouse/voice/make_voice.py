# The Lighthouse Keeper's Last Night: a three-voice cast (Kokoro): narrator am_adam, Ada bf_emma, the captain bm_george.
# Reads script_cast.txt (SPEAKER|line); writes voice/voice.wav + voice/segments.json.
import json, subprocess, sys, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
P = "/tmp/claude-0/s/351090826794/scratchpad/kokoro/"
k = Kokoro(P + "kokoro-v1.0.onnx", P + "voices-v1.0.bin")
CAST = {"N": ("am_adam", 1.0, "en-us"), "ADA": ("bf_emma", 0.92, "en-gb"), "CAP": ("bm_george", 0.9, "en-gb")}
SR = 24000
# pause after each line (s): longer on the big beats
GAP = {2: 0.75, 4: 0.6, 5: 0.5, 7: 0.45, 9: 0.6, 10: 0.5, 12: 0.5, 14: 0.8, 15: 0.5, 16: 0.55, 17: 0.65, 18: 0.7}
out, segs, t = [], [], 0.25
out.append(np.zeros(int(SR * 0.25), np.float32))
lines = [l.rstrip("\n").split("|", 1) for l in open("script_cast.txt") if l.strip()]
for i, (who, text) in enumerate(lines, 1):
    v, sp, lang = CAST[who]
    a, sr = k.create(text, voice=v, speed=sp, lang=lang); sf.write("/tmp/l.wav", a, sr)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "/tmp/l.wav", "-af", "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,loudnorm=I=-16:TP=-2:LRA=11", "-ar", str(SR), "-ac", "1", "/tmp/o.wav"], check=True)
    b, _ = sf.read("/tmp/o.wav", dtype="float32")
    segs.append({"who": who, "text": text, "start": round(t, 3), "end": round(t + len(b) / SR, 3)})
    gap = GAP.get(i, 0.35)
    out += [b, np.zeros(int(SR * gap), np.float32)]; t += len(b) / SR + gap
sf.write("voice/voice.wav", np.concatenate(out), SR)
json.dump(segs, open("voice/segments.json", "w"), indent=0)
print(f"{t:.1f} s, {len(segs)} lines")
for s in segs: print(f"{s['start']:6.2f}-{s['end']:6.2f} {s['who']:3} {s['text']}")
