"""
Voiceover + sound effects for a story, with word timings shared by the 3D shot and Remotion.

Voice engines (script.json -> voice.engine):
  "elevenlabs"  ElevenLabs text-to-speech with exact word timestamps (needs a working API key)
  "kokoro"      local Kokoro model (.models/, Apache-2.0), word times estimated per line

    .venv/bin/python scripts/make-voice.py one-rule            # voice (cached) + sfx (cached)
    .venv/bin/python scripts/make-voice.py one-rule --force    # regenerate everything

Reads   stories/<id>/script.json
Writes  remotion/public/audio/<id>/vo_raw.mp3      ElevenLabs output (normal pitch)
        remotion/public/audio/<id>/vo.mp3          pitched up (script.voice.pitch) and sped up (voice.tempo)
        remotion/public/audio/<id>/sfx_<name>.mp3  ElevenLabs sound effects
        stories/<id>/timing.json                   words, lines (beats) and captions, in ms on the final audio

ElevenLabs is reached through the session proxy, which adds the API key. If ElevenLabs is not
available, sound effects fall back to simple synthesized ones (see synth_sfx).
"""
import base64
import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.request

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.elevenlabs.io/v1"
TAIL_MS = 1300  # default: picture keeps going after the last word (script.json "tail" overrides, seconds)


def post(path, body, accept="application/json"):
    req = urllib.request.Request(API + path, data=json.dumps(body).encode(), method="POST",
                                 headers={"Content-Type": "application/json", "Accept": accept,
                                          "xi-api-key": os.environ.get("ELEVENLABS_API_KEY", "proxy-injected")})
    with urllib.request.urlopen(req, timeout=180) as r:
        return r.read()


def words_from_alignment(al):
    """Group character timings into words (split on whitespace)."""
    words, cur = [], None
    for ch, s, e in zip(al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]):
        if ch.isspace():
            if cur:
                words.append(cur)
                cur = None
            continue
        if cur is None:
            cur = {"text": ch, "start": s, "end": e}
        else:
            cur["text"] += ch
            cur["end"] = e
    if cur:
        words.append(cur)
    return words


def kokoro_voice(script, raw_wav):
    """Per-line Kokoro synthesis, joined with short gaps. Returns word timings (seconds, raw audio)."""
    import soundfile as sf
    from kokoro_onnx import Kokoro
    v = script["voice"]
    k = Kokoro(os.path.join(ROOT, ".models", "kokoro.onnx"), os.path.join(ROOT, ".models", "voices.bin"))
    mix = v["kokoro_voice"]  # {"am_puck": 0.6, "af_heart": 0.4}
    style = sum(k.get_voice_style(name) * w for name, w in mix.items())
    sr = 44100
    lead = script.get("lead_in", 0.0)
    out, words, t = [np.zeros(int(lead * sr), np.float32)], [], lead
    tape = v.get("tape_pitch", 1.0)  # >1: speak slower, then play faster (clean pitch-up, no echo/phasing)
    lock = script.get("lock_timing") and os.path.exists(os.path.join(ROOT, "stories", script["id"], "timing.json"))
    locked = json.load(open(os.path.join(ROOT, "stories", script["id"], "timing.json")))["beats"] if lock else None
    stats = []
    for line in script["lines"]:
        target = None
        if locked:  # invert the word-time estimate below so the line keeps its exact length
            bt = locked[line["beat"]]
            ws = [len(w.strip(".,!?")) + 1.5 + pause_of(w) for w in line["say"].split()]
            target = (bt["endMs"] - bt["startMs"]) / 1000 * sum(ws) / (sum(ws) - pause_of(line["say"].split()[-1]))
        # Let Kokoro itself hit the target length by adjusting its speaking speed (no time-stretching,
        # which smears the voice). Lengths are measured after the tape pitch-up (which shortens by 1/tape).
        speed = v.get("speed", 1.0) / tape
        for _ in range(6):
            raw_a, sr0 = k.create(line["say"], voice=style, speed=speed, lang="en-us")
            raw_a = trim_silence(raw_a, sr0)
            d = len(raw_a) / sr0 / tape
            if not target or abs(d - target) / target < 0.008:
                break
            speed *= d / (target * 0.997)
        audio = resample(raw_a, sr0, sr, tape)
        if target:  # pad/trim the last few milliseconds of silence so the line is exactly on time
            n = int(round(target * sr))
            audio = np.pad(audio, (0, max(0, n - len(audio))))[:n]
        stats.append(f"{line['beat']}: speed {speed * tape:.2f}")
        dur = len(audio) / sr
        # spread the line's duration over its words by length, with extra weight for pauses
        toks = line["say"].split()
        weights = [len(w.strip(".,!?")) + 1.5 + pause_of(w) for w in toks]
        total, acc = sum(weights), 0.0
        for w, wt in zip(toks, weights):
            pause = pause_of(w)
            start = t + dur * acc / total
            end = t + dur * (acc + wt - pause) / total
            words.append({"text": w, "start": start, "end": end})
            acc += wt
        gap = line.get("pauseAfter", 0.32 if line["say"].endswith("...") else 0.2)
        out += [audio, np.zeros(int(gap * sr), np.float32)]
        t += dur + gap
    sf.write(raw_wav, np.concatenate(out), sr)
    print("  kokoro line speeds:", ", ".join(stats))
    return words


def pause_of(w):
    """Extra weight a word gets for the pause after it (used to spread a line's duration over its words)."""
    return 5 if w.endswith("...") else 2.5 if w.endswith(",") else 0


def resample(a, sr_in, sr_out, rate_factor=1.0):
    """Play `a` (recorded at sr_in) rate_factor times faster and resample to sr_out (soxr, very high quality)."""
    import soundfile as sf
    import tempfile
    with tempfile.TemporaryDirectory() as d:
        src, dst = os.path.join(d, "a.wav"), os.path.join(d, "b.wav")
        sf.write(src, a, sr_in)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-af",
                        f"asetrate={sr_in * rate_factor},aresample={sr_out}:resampler=soxr:precision=33", dst], check=True)
        out, _ = sf.read(dst, dtype="float32")
    return out


def tape_and_fit(a, sr_in, tape, target_seconds, sr_out):
    """Tape-speed pitch-up by `tape`, then (optionally) a tiny high-quality tempo nudge to hit target_seconds."""
    import soundfile as sf
    import tempfile
    out = resample(a, sr_in, sr_out, tape)
    if target_seconds:
        k = (len(out) / sr_out) / target_seconds  # >1: needs to get shorter
        with tempfile.TemporaryDirectory() as d:
            src, dst = os.path.join(d, "a.wav"), os.path.join(d, "b.wav")
            sf.write(src, out, sr_out)
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-af",
                            f"rubberband=tempo={k}:pitchq=quality:window=short:transients=crisp", dst], check=True)
            out, _ = sf.read(dst, dtype="float32")
    return out


def trim_silence(a, sr, thresh=0.012):
    env = np.convolve(np.abs(a), np.ones(int(0.01 * sr)) / int(0.01 * sr), mode="same")
    idx = np.where(env > thresh)[0]
    if not len(idx):
        return a
    pad = int(0.03 * sr)
    return a[max(0, idx[0] - pad): min(len(a), idx[-1] + pad)]


def synth_sfx(name, seconds, path, sr=44100):
    """Fallback sound effects made from noise and sine sweeps (used when ElevenLabs is unavailable)."""
    import soundfile as sf
    n = int(seconds * sr)
    t = np.arange(n) / sr
    rng = np.random.default_rng(len(name))
    noise = rng.standard_normal(n).astype(np.float32)

    def lowpass(x, cutoff):  # one-pole, cutoff may vary over time
        a = np.exp(-2 * np.pi * np.broadcast_to(cutoff, x.shape) / sr)
        y = np.zeros_like(x)
        acc = 0.0
        for i in range(len(x)):
            acc = a[i] * acc + (1 - a[i]) * x[i]
            y[i] = acc
        return y

    name = re.sub(r"\d+$", "", name)  # glitch2 -> glitch
    if name == "zap":      # electric dash: fast rising band of noise with crackles
        sweep = lowpass(noise, 800 + 7000 * np.clip(t / 0.25, 0, 1)) * np.exp(-np.maximum(t - 0.2, 0) * 6)
        crack = lowpass(((rng.random(n) > 0.995) * rng.standard_normal(n) * 4).astype(np.float32), 6000) * np.exp(-t * 3)
        x = sweep / (np.abs(sweep).max() + 1e-6) + crack
    elif name == "cheer":  # crowd applause: many short claps with a warm noise bed
        x = np.zeros(n, np.float32)
        for c in rng.uniform(0, seconds * 0.9, int(seconds * 90)):
            i = int(c * sr)
            L = min(n - i, int(0.03 * sr))
            x[i:i + L] += rng.standard_normal(L).astype(np.float32) * np.exp(-np.arange(L) / (0.006 * sr)) * rng.uniform(0.3, 1)
        x = x + 0.15 * lowpass(noise, 1500)
        x *= np.clip(t / 0.15, 0, 1) * np.clip((seconds - t) / 0.8, 0, 1)
    elif name == "ignite":   # rising whoosh into a deep boom
        whoosh = lowpass(noise, 300 + 5000 * np.clip(t / 0.35, 0, 1) ** 2) * np.exp(-np.maximum(t - 0.35, 0) * 5)
        boom = np.sin(2 * np.pi * (70 * t - 25 * t ** 2)) * np.exp(-t * 3.2) * (t > 0.3)
        x = 0.9 * whoosh / (np.abs(whoosh).max() + 1e-6) + 1.0 * boom
    elif name == "aura":   # steady roar with crackles
        roar = lowpass(noise, 900) * (0.8 + 0.2 * np.sin(2 * np.pi * 3.1 * t))
        crack = (rng.random(n) > 0.9993) * rng.random(n) * 6
        x = roar / (np.abs(roar).max() + 1e-6) * 0.7 + lowpass(crack.astype(np.float32), 4000)
        x *= np.clip(t / 0.3, 0, 1) * np.clip((seconds - t) / 0.4, 0, 1)
    elif name == "glitch":  # stuttering square zaps
        gate = (np.floor(t * 28) % 2 == 0) * (t < seconds * 0.8)
        x = np.sign(np.sin(2 * np.pi * (900 - 600 * t / seconds) * t)) * gate * 0.5 + noise * gate * 0.25
        x *= np.exp(-t * 1.5)
    elif name == "sting":  # low dropping hit
        x = np.tanh(3 * np.sin(2 * np.pi * (90 * t - 18 * t ** 2))) * np.exp(-t * 1.6)
    else:
        return False
    x = (x / (np.abs(x).max() + 1e-6) * 0.85).astype(np.float32)
    wav = path.replace(".mp3", ".wav")
    sf.write(wav, x, sr)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-b:a", "192k", path], check=True)
    os.remove(wav)
    return True


def make_music(seconds, path, opts, sr=44100):
    """Original storytelling bed: minor-key pad, plucked arpeggio and soft bass (i-VI-III-VII), synthesized."""
    import soundfile as sf
    from scipy.signal import lfilter
    bpm = opts.get("bpm", 96)
    beat = 60 / bpm
    n = int((seconds + 1) * sr)
    t = np.arange(n) / sr
    out = np.zeros(n, np.float32)
    hz = lambda m: 440 * 2 ** ((m - 69) / 12)
    prog = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]  # Am F C G
    bar = 4 * beat
    for b in range(int(seconds / bar) + 2):
        chord = prog[b % 4]
        t0 = b * bar
        i0, i1 = int(t0 * sr), min(n, int((t0 + bar + 0.6) * sr))
        tt = t[i0:i1] - t0
        env = np.clip(tt / 0.8, 0, 1) * np.clip((bar + 0.6 - tt) / 0.6, 0, 1)
        for m in chord:  # pad: two detuned voices per note
            for det in (-0.12, 0.12):
                f = hz(m) * 2 ** (det / 12)
                out[i0:i1] += 0.05 * env * (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(4 * np.pi * f * tt))
        bi = min(n, int((t0 + bar) * sr))  # bass
        bt = t[i0:bi] - t0
        out[i0:bi] += 0.16 * np.sin(2 * np.pi * hz(chord[0] - 12) * bt) * np.exp(-bt * 1.2)
        arp = chord + [chord[0] + 12]
        for k in range(8):  # eighth-note bell arpeggio, an octave up
            s0 = t0 + k * beat / 2
            j0, j1 = int(s0 * sr), min(n, int((s0 + 0.6) * sr))
            at = t[j0:j1] - s0
            f = hz(arp[(k * 3) % 4] + 12)
            out[j0:j1] += 0.025 * np.exp(-at * 16) * (np.sin(2 * np.pi * f * at) + 0.15 * np.sin(4 * np.pi * f * at))
    out = lfilter([0.18], [1, -0.82], out).astype(np.float32)  # soften highs
    fade = np.clip((seconds - t) / 1.5, 0, 1) * np.clip(t / 0.5, 0, 1)
    out = (out * fade / (np.abs(out).max() + 1e-6) * 0.9).astype(np.float32)
    wav = path.replace(".mp3", ".wav")
    sf.write(wav, out, sr)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-b:a", "160k", path], check=True)
    os.remove(wav)


def main():
    sid = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith("-") else "one-rule"
    force = "--force" in sys.argv
    story_dir = os.path.join(ROOT, "stories", sid)
    script = json.load(open(os.path.join(story_dir, "script.json")))
    audio_dir = os.path.join(ROOT, "remotion", "public", "audio", sid)
    os.makedirs(audio_dir, exist_ok=True)
    v = script["voice"]

    engine = v.get("engine", "elevenlabs")
    raw = os.path.join(audio_dir, "vo_raw.mp3" if engine == "elevenlabs" else "vo_raw.wav")
    align_path = os.path.join(story_dir, f"alignment_{engine}.json")
    if engine == "elevenlabs":
        text = " ".join(line["say"] for line in script["lines"])
        if force or not os.path.exists(raw) or not os.path.exists(align_path):
            print("voice: ElevenLabs text-to-speech with timestamps")
            res = json.loads(post(f"/text-to-speech/{v['voice_id']}/with-timestamps?output_format=mp3_44100_128",
                                  {"text": text, "model_id": v["model_id"], "voice_settings": v["settings"]}))
            open(raw, "wb").write(base64.b64decode(res["audio_base64"]))
            json.dump({"words": words_from_alignment(res["alignment"])}, open(align_path, "w"))
    else:
        if force or not os.path.exists(raw) or not os.path.exists(align_path):
            print("voice: Kokoro (local)")
            json.dump({"words": kokoro_voice(script, raw)}, open(align_path, "w"))
    spoken = json.load(open(align_path))["words"]

    # High-pitched voice: raise pitch (formants shift too, for the classic "story voice"), speed up slightly.
    pitch, tempo = v.get("pitch", 1.0), v.get("tempo", 1.0)
    vo = os.path.join(audio_dir, "vo.mp3")
    chain = "loudnorm=I=-14:TP=-1.5:LRA=9"
    if pitch != 1.0 or tempo != 1.0:  # high-quality settings; the cleaner path is voice.tape_pitch (Kokoro)
        chain = f"rubberband=pitch={pitch}:tempo={tempo}:pitchq=quality:window=short:transients=crisp," + chain
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-af", chain, "-ar", "44100", "-b:a", "192k", vo], check=True)

    # Word timings on the final (sped-up) audio, mapped to the caption text (same words, emphasis in caps).
    # caption words ("|" in the caption text forces a new caption page there)
    shown = [w for line in script["lines"] for w in line["show"].split() if w != "|"]
    if len(spoken) != len(shown):
        sys.exit(f"word count mismatch: spoken {len(spoken)} vs shown {len(shown)}")
    ms = lambda sec: round(sec / tempo * 1000)
    words = [{"text": sh, "startMs": ms(sp["start"]), "endMs": ms(sp["end"])} for sp, sh in zip(spoken, shown)]

    lines, captions, k = {}, [], 0
    for line in script["lines"]:
        toks = line["show"].split()
        breaks, i = set(), -1
        for tok in toks:
            if tok == "|":
                breaks.add(i)
            else:
                i += 1
        n = i + 1
        ws = words[k:k + n]
        lines[line["beat"]] = {"startMs": ws[0]["startMs"], "endMs": ws[-1]["endMs"],
                               "words": {w["text"].strip(".,!?\"'").lower(): w["startMs"] for w in ws}}
        for i, w in enumerate(ws):
            captions.append({"text": (" " if captions and i > 0 else "") + w["text"], "startMs": w["startMs"],
                             "endMs": w["endMs"], "timestampMs": None, "confidence": None,
                             **({"pageBreakAfter": True} if i == n - 1 or i in breaks else {})})
        k += n

    tail_ms = round(script.get("tail", TAIL_MS / 1000) * 1000)
    timing = {"id": sid, "fps": 30, "durationMs": words[-1]["endMs"] + tail_ms, "plate": f"plates/{sid}.mp4",
              "audio": {"vo": f"audio/{sid}/vo.mp3"}, "beats": lines, "captions": captions}

    for fx in script.get("sfx", []):
        path = os.path.join(audio_dir, f"sfx_{fx['id']}.mp3")
        if force or not os.path.exists(path) or os.path.getsize(path) == 0:
            try:
                data = post("/sound-generation", {"text": fx["prompt"], "duration_seconds": fx["seconds"],
                                                  "prompt_influence": 0.5}, accept="audio/mpeg")
                open(path, "wb").write(data)
                print(f"sfx: {fx['id']} (ElevenLabs)")
            except urllib.error.HTTPError as e:
                ok = synth_sfx(fx["id"], fx["seconds"], path)
                print(f"sfx: {fx['id']} ElevenLabs {e.code}; {'synthesized fallback' if ok else 'skipped'}")
                if not ok:
                    continue
        timing["audio"][fx["id"]] = f"audio/{sid}/sfx_{fx['id']}.mp3"
        if "at" in fx:  # cue: [beat, word, offset seconds] -> start time (and optional end) on the final audio
            at = lambda c: lines[c[0]]["words"][c[1]] + round(c[2] * 1000)
            cue = {"src": timing["audio"][fx["id"]], "startMs": max(0, at(fx["at"])), "volume": fx.get("volume", 1.0)}
            if "until" in fx:
                cue["endMs"] = at(fx["until"])
            timing.setdefault("cues", []).append(cue)

    if script.get("endCard"):
        timing["endCard"] = {"text": script["endCard"], "startMs": words[-1]["endMs"] + 500}
    if "music" in script:
        path = os.path.join(audio_dir, "music.mp3")
        if force or not os.path.exists(path):
            print("music: synthesizing bed")
            make_music(timing["durationMs"] / 1000, path, script["music"])
        timing["audio"]["music"] = f"audio/{sid}/music.mp3"
        timing.setdefault("cues", []).insert(0, {"src": timing["audio"]["music"], "startMs": 0,
                                                 "endMs": timing["durationMs"], "volume": script["music"].get("volume", 0.15),
                                                 # lower the music while the voice speaks
                                                 "duck": [[l["startMs"], l["endMs"]] for l in lines.values()], "duckTo": 0.45})
    json.dump(timing, open(os.path.join(story_dir, "timing.json"), "w"), indent=2)
    print(f"✓ {sid}: {len(words)} words, {timing['durationMs'] / 1000:.2f}s")
    for b, l in lines.items():
        print(f"  {b:6s} {l['startMs'] / 1000:6.2f}s – {l['endMs'] / 1000:6.2f}s")


if __name__ == "__main__":
    main()
