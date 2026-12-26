# Adam (Kokoro am_adam) reads script.txt line by line; each [mood] sets speed, pitch, a style blend, loudness and FX.
import re, json, subprocess, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
k = Kokoro("/tmp/claude-0/-home-user-BiyaheTa-Bai/36be4e1a-f2b8-5326-adba-b348ad8dd1f7/scratchpad/kokoro/kokoro-v1.0.onnx", "/tmp/claude-0/-home-user-BiyaheTa-Bai/36be4e1a-f2b8-5326-adba-b348ad8dd1f7/scratchpad/kokoro/voices-v1.0.bin")
A = k.get_voice_style("am_adam")
mix = lambda o, w: (1 - w) * A + w * k.get_voice_style(o)
# mood: style, speed, semitones, target LUFS, extra filter, pause after (s)
M = {
 "normal":   (A, 1.05, 0, -16, "", 0.35),
 "happy":    (mix("am_puck", .35), 1.12, 1.0, -16, "", 0.35),
 "excited":  (mix("am_puck", .5), 1.2, 1.5, -15, "", 0.4),
 "sad":      (mix("am_onyx", .3), 0.85, -1.0, -18, "", 0.6),
 "angry":    (mix("am_fenrir", .45), 1.15, 0.3, -15, ",acompressor=threshold=-18dB:ratio=4", 0.35),
 "scared":   (mix("am_echo", .35), 1.1, 1.2, -17, ",tremolo=f=6:d=0.12", 0.35),
 "suspense": (mix("am_onyx", .4), 0.82, -1.5, -18, "", 0.6),
 "whisper":  (mix("am_echo", .3), 0.92, 0, -21, ",highpass=f=300", 0.45),
 "shocked":  (mix("am_puck", .4), 1.18, 2.0, -15, "", 0.35),
}
out, segs, t, SR = [], [], 0.0, 24000
for line in open("script.txt"):
    m = re.match(r"\[(\w+)\]\s*(.+)", line.strip())
    if not m: continue
    mood, text = m.groups(); st, sp, semi, lufs, fx, gap = M[mood]
    a, sr = k.create(text, voice=st, speed=sp, lang="en-us"); sf.write("/tmp/l.wav", a, sr)
    r = 2 ** (semi / 12)
    af = f"asetrate={int(sr*r)},aresample={sr},atempo={1/r:.4f}{fx},loudnorm=I={lufs}:TP=-2:LRA=11"
    subprocess.run(["ffmpeg","-v","error","-y","-i","/tmp/l.wav","-af",af,"-ar",str(SR),"-ac","1","/tmp/o.wav"], check=True)
    b, _ = sf.read("/tmp/o.wav", dtype="float32")
    segs.append({"mood": mood, "text": text, "start": round(t, 3), "end": round(t + len(b)/SR, 3)})
    out += [b, np.zeros(int(SR*gap), np.float32)]; t += len(b)/SR + gap
sf.write("voice/voice.wav", np.concatenate(out), SR)
json.dump(segs, open("voice/segments.json", "w"), indent=0)
print(f"{t:.1f} s, {len(segs)} lines")
