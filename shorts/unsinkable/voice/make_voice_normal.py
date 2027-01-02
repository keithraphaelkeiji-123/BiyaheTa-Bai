# Plain Adam (no emotion blend, pitch or FX) read line by line, each line fitted to the emotional take's slot
# (same start + length) so the finished picture and word-by-word captions stay in sync.
import json, subprocess, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
P = "/tmp/claude-0/-home-user-BiyaheTa-Bai/36be4e1a-f2b8-5326-adba-b348ad8dd1f7/scratchpad/kokoro/"
k = Kokoro(P + "kokoro-v1.0.onnx", P + "voices-v1.0.bin")
A = k.get_voice_style("am_adam"); SR = 24000
segs = json.load(open("voice/segments.json"))
total = int(SR * (segs[-1]["end"] + 1.0)); out = np.zeros(total, np.float32)
def gen(text, sp):
    a, sr = k.create(text, voice=A, speed=sp, lang="en-us"); return a, sr
for s in segs:
    L = s["end"] - s["start"]
    a, sr = gen(s["text"], 1.05)
    sp = float(np.clip(1.05 * (len(a) / sr) / L, 0.8, 1.35))
    a, sr = gen(s["text"], sp); sf.write("/tmp/l.wav", a, sr)
    tempo = (len(a) / sr) / L
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "/tmp/l.wav", "-af", f"atempo={tempo:.5f},loudnorm=I=-16:TP=-2:LRA=11",
                    "-ar", str(SR), "-ac", "1", "/tmp/o.wav"], check=True)
    b, _ = sf.read("/tmp/o.wav", dtype="float32"); b = b[:int(L * SR)]
    i = int(s["start"] * SR); out[i:i + len(b)] = b
    print(f'{s["mood"]:9s} speed {sp:.2f} tempo {tempo:.2f}  {s["text"][:40]}')
sf.write("voice/voice_normal.wav", out, SR)
