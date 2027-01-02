# Waka Waka 2027 (safari promo): Plain Adam (Kokoro am_adam, speed 1.05) reads script.txt line by line with short pauses; writes voice.wav + segments.json.
import json, subprocess, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
P = "/tmp/claude-0/-home-user-BiyaheTa-Bai/36be4e1a-f2b8-5326-adba-b348ad8dd1f7/scratchpad/kokoro/"
k = Kokoro(P + "kokoro-v1.0.onnx", P + "voices-v1.0.bin")
A = k.get_voice_style("am_adam"); SR = 24000
R = [("2027", "twenty twenty-seven"), ("July 17,", "July seventeenth,"), ("July 22,", "July twenty-second,"), ("4x4", "four by four"),
     ("3,688", "three thousand, six hundred and eighty-eight"), ("35", "thirty-five"), ("Ukutula", "Oo-koo-too-lah"), ("Lesedi", "Leh-seh-dee"),
     ("Pilanesberg", "Pillanes-berg"), ("Groot Constantia", "Groot Constan-tia"), ("Biyahe Ta Bai", "Bee-yah-heh Tah Bye"), ("Qatar", "Kah-tar")]
def SAY(t):
    for a, b in R: t = t.replace(a, b)
    return t
out, segs, t = [], [], 0.0
for text in [l.strip() for l in open("script.txt") if l.strip()]:
    say = SAY(text)
    a, sr = k.create(say, voice=A, speed=1.2, lang="en-us"); sf.write("/tmp/l.wav", a, sr)
    subprocess.run(["ffmpeg","-v","error","-y","-i","/tmp/l.wav","-af","loudnorm=I=-16:TP=-2:LRA=11","-ar",str(SR),"-ac","1","/tmp/o.wav"], check=True)
    b, _ = sf.read("/tmp/o.wav", dtype="float32")
    segs.append({"text": text, "start": round(t, 3), "end": round(t + len(b)/SR, 3)})
    gap = 0.3 if text.endswith(("?", "...")) else 0.22
    out += [b, np.zeros(int(SR*gap), np.float32)]; t += len(b)/SR + gap
sf.write("voice/voice.wav", np.concatenate(out), SR)
json.dump(segs, open("voice/segments.json", "w"), indent=0)
print(f"{t:.1f} s, {len(segs)} lines, {sum(len(s['text'].split()) for s in segs)} words")
