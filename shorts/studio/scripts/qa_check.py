# Video QA with a verdict. Checks a finished (or test) short and exits 1 on any FAIL.
# Usage: python3 scripts/qa_check.py <video.mp4> <outdir> [--audit scene_audit.json] [--frames N] [--chunk 125]
#                                   [--no-shimmer] [--audio mix.wav]
#   --audit   the scene_audit.json of the same video: gives the shot list (cuts, crossfades, the flash) so planned
#             changes are not reported as pops, and the expected frame count.
# FAIL: wrong specs (1080x1920, 30 fps, h264 yuv420p, AAC), wrong frame count, audio/video length mismatch > 0.1 s,
#       loudness outside -16..-12 LUFS, true peak above 0 dBTP, black runs >= 2 frames, frozen runs >= 0.4 s,
#       an unplanned jump exactly on a render-chunk seam (stale or missing chunk).
# WARN: true peak above -0.5 dBTP, silences > 1.5 s inside the narration, single black frames, unplanned pops,
#       duplicated frames, shimmer hotspots (motion-compensated blink test: thin lines or surfaces that flicker while
#       the rest of the picture moves smoothly). Every WARN gets an 8-frame full-resolution strip to look at.
# Always writes: report.md, qa.json, 6 fps contact sheets of 6 s each with timestamps (sheets/), strips/.
import json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw

args = sys.argv[1:]
def opt(name, default=None, flag=False):
    if name not in args: return default
    i = args.index(name)
    if flag: args.pop(i); return True
    v = args[i + 1]; del args[i:i + 2]; return v
audit = opt("--audit"); frames_exp = opt("--frames"); chunk = int(opt("--chunk", "125")); audio_src = opt("--audio")
no_shimmer = opt("--no-shimmer", False, True)
vid, out = args[0], args[1]
os.makedirs(out, exist_ok=True); os.makedirs(os.path.join(out, "sheets"), exist_ok=True); os.makedirs(os.path.join(out, "strips"), exist_ok=True)
run = lambda *a: subprocess.run(a, capture_output=True, text=True)
F_, W_, I_ = [], [], []  # FAIL, WARN, INFO
fail, warn, info = F_.append, W_.append, I_.append

A = json.load(open(audit)) if audit else {}
shots = A.get("shotList", [])
if frames_exp is None and A.get("frames"): frames_exp = A["frames"]
planned = set()
for s in shots:
    x = s.get("xfade", 0); planned.update(range(s["a"] - x // 2 - 1, s["a"] + x // 2 + 9))  # cut/crossfade + whip-in
if A.get("flash", -100) >= 0: planned.update(range(A["flash"] - 1, A["flash"] + 6))

# ---------------- specs ----------------
pr = json.loads(run("ffprobe", "-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height,r_frame_rate,nb_frames,pix_fmt,duration,sample_rate,channels:format=duration,size", "-of", "json", vid).stdout)
v = next(s for s in pr["streams"] if s["codec_type"] == "video")
au = [s for s in pr["streams"] if s["codec_type"] == "audio"]
nb = int(v.get("nb_frames", 0)); dur = float(pr["format"]["duration"])
info(f"file {os.path.basename(vid)}: {v['width']}x{v['height']} {v['codec_name']} {v.get('pix_fmt')} {v['r_frame_rate']} fps, {nb} frames, {dur:.3f} s, {int(pr['format']['size']) / 1e6:.1f} MB")
if (v["width"], v["height"]) not in ((1080, 1920), (1440, 2560)): fail(f"size {v['width']}x{v['height']}, expected 1080x1920 or 1440x2560")
if v["r_frame_rate"] != "30/1": fail(f"frame rate {v['r_frame_rate']}, expected 30/1")
if v["codec_name"] != "h264" or v.get("pix_fmt") != "yuv420p": fail(f"codec {v['codec_name']} {v.get('pix_fmt')}, expected h264 yuv420p")
if frames_exp and nb != int(frames_exp): fail(f"{nb} frames, expected {frames_exp}")
if not au: fail("no audio stream")
else:
    a = au[0]
    if a["codec_name"] != "aac": fail(f"audio codec {a['codec_name']}, expected aac")
    ad = float(a.get("duration", dur)); vd = float(v.get("duration", dur))
    if abs(ad - vd) > 0.1: fail(f"audio {ad:.2f} s vs video {vd:.2f} s")
    if audio_src:
        sd = float(json.loads(run("ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", audio_src).stdout)["format"]["duration"])
        if sd - vd > 0.1: fail(f"the mix is {sd:.2f} s but the video only {vd:.2f} s: audio cut off")
    e = run("ffmpeg", "-nostats", "-i", vid, "-map", "0:a:0", "-af", "ebur128=peak=true", "-f", "null", "-").stderr
    tail = e[e.rfind("Summary:"):]
    get = lambda key: float(next(l for l in tail.splitlines() if l.strip().startswith(key)).split()[1])
    I, LRA, TP = get("I:"), get("LRA:"), get("Peak:")
    info(f"loudness {I:.1f} LUFS, range {LRA:.1f} LU, true peak {TP:+.1f} dBTP")
    if not -16 <= I <= -12: fail(f"loudness {I:.1f} LUFS, expected -16..-12 (target -14)")
    if TP > 0: fail(f"true peak {TP:+.1f} dBTP: clipping (limit before the AAC encode)")
    elif TP > -0.5: warn(f"true peak {TP:+.1f} dBTP, close to clipping")
    e = run("ffmpeg", "-nostats", "-i", vid, "-map", "0:a:0", "-af", "silencedetect=n=-45dB:d=1.5", "-f", "null", "-").stderr
    for l in e.splitlines():
        if "silence_end" in l:
            end = float(l.split("silence_end:")[1].split("|")[0]); ln = float(l.split("silence_duration:")[1])
            if end - ln > 0.3 and end < dur - 3: warn(f"silence of {ln:.1f} s ending at {end:.1f} s, inside the narration")

# ---------------- picture: per-frame stats ----------------
W, H = 180, 320
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", vid, "-vf", f"scale={W}:{H}:flags=area", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True).stdout
Fr = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3); n = len(Fr)
luma = (Fr.astype(np.float32) / 255) @ np.array([0.2126, 0.7152, 0.0722], np.float32)
mean = luma.reshape(n, -1).mean(1)
diff = np.abs(np.diff(Fr.astype(np.int16), axis=0)).mean(axis=(1, 2, 3))
med = np.array([np.median(diff[max(0, i - 8):i + 9]) for i in range(len(diff))])
spans = lambda idx: [(g[0], g[-1]) for g in np.split(np.array(idx), np.where(np.diff(idx) != 1)[0] + 1)] if len(idx) else []
ts = lambda f: f"{int(f / 30 // 60)}:{f / 30 % 60:05.2f}"
strip_req = []  # (frame, label)
for a, b in spans([i for i in range(n) if mean[i] < 0.04 and i not in planned]):
    (fail if b > a else warn)(f"black frame{'s' if b > a else ''} {a}-{b} ({ts(a)})"); strip_req.append((max(0, a - 3), "black"))
run0 = None
for i in range(len(diff) + 1):
    still = i < len(diff) and diff[i] < 0.02
    if still and run0 is None: run0 = i
    if not still and run0 is not None:
        if i - run0 >= 12: fail(f"frozen picture {run0}-{i} ({ts(run0)}, {(i - run0) / 30:.1f} s)"); strip_req.append((run0, "frozen"))
        run0 = None
dups = [i + 1 for i in range(len(diff)) if diff[i] == 0 and 0 < i < len(diff) - 1 and diff[i - 1] > 0.3 and diff[i + 1] > 0.3]
if dups: warn(f"{len(dups)} duplicated frames in moving footage (dropped/doubled frame): {dups[:12]}"); strip_req += [(max(0, d - 3), "dup") for d in dups[:3]]
pops = [i + 1 for i in range(len(diff)) if diff[i] > 3 * med[i] + 1.0 and (i + 1) not in planned]
seams = [p for p in pops if p % chunk == 0]
for p in seams: fail(f"jump on render-chunk seam at frame {p} ({ts(p)}): stale, missing or misaligned chunk"); strip_req.append((p - 4, "seam"))
other = [p for p in pops if p % chunk]
if other: warn(f"{len(other)} unplanned picture jumps: " + ", ".join(f"{p} ({ts(p)})" for p in other[:15])); strip_req += [(p - 4, "pop") for p in other[:6]]

# ---------------- shimmer hotspots (motion-compensated blink test) ----------------
hot = []
if not no_shimmer:
    import cv2
    SW, SH = 540, 960
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    gx, gy = np.meshgrid(np.arange(SW, dtype=np.float32), np.arange(SH, dtype=np.float32))
    def warp(src, ref):
        fl = dis.calc(ref, src, None)
        return cv2.remap(src, gx + fl[..., 0], gy + fl[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(np.int16)
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-i", vid, "-vf", f"scale={SW}:{SH}:flags=area,format=gray", "-f", "rawvideo", "-"], stdout=subprocess.PIPE)
    fs = SW * SH
    rd = lambda: (lambda b: None if len(b) < fs else np.frombuffer(b, np.uint8).reshape(SH, SW))(p.stdout.read(fs))
    C = 6  # 6x6-pixel cells at 540x960
    maps = np.zeros((n, SH // C, SW // C), np.uint8)
    a_, b_ = rd(), rd(); t = 1
    while b_ is not None:
        c_ = rd()
        if c_ is None: break
        pa, pc, B = warp(a_, b_), warp(c_, b_), b_.astype(np.int16)
        m = (np.minimum(abs(B - pa), abs(B - pc)) - abs(pa - pc)) > 25
        maps[t] = m.reshape(SH // C, C, SW // C, C).sum((1, 3)) >= 2
        a_, b_ = b_, c_; t += 1
    p.wait()
    ok = np.ones(n, bool); ok[list(i for i in planned if 0 <= i < n)] = False
    ok &= maps.reshape(n, -1).mean(1) < 0.03          # whole-frame change (shake, flash): not shimmer
    rep = np.zeros(maps.shape, np.int16)
    for k in range(10): rep[:n - k] += maps[k:] * ok[k:, None, None]
    rep = (rep >= 4) & ok[:, None, None]               # the same cell blinks 4+ times within 10 frames
    per = rep.reshape(n, -1).sum(1)
    by_shot = []
    for s in shots or [{"id": 0, "a": 0, "b": n}]:
        a, b = s["a"], min(s["b"], n)
        if b > a: by_shot.append((s["id"], a, b, float(per[a:b].mean())))
    info("shimmer per shot (repeat-blink cells per frame): " + ", ".join(f"{i}:{v:.0f}" for i, _, _, v in by_shot))
    # hotspots: the strongest frames, at least 20 frames apart, located by the centroid of their cells
    order = np.argsort(-per); taken = []
    for f in order:
        if per[f] < 25 or len(taken) >= 8: break
        if any(abs(f - g) < 20 for g in taken): continue
        taken.append(int(f)); ys, xs = np.nonzero(rep[f])
        hot.append((int(f), int(per[f]), int(np.median(xs) * C * 2), int(np.median(ys) * C * 2)))
    for f, cnt, cx, cy in sorted(hot):
        warn(f"shimmer hotspot at frame {f} ({ts(f)}), {cnt} cells, around x={cx} y={cy} (see strips/)")
    np.save(os.path.join(out, "shimmer_per_frame.npy"), per)

# ---------------- strips: 8 consecutive full-resolution frames ----------------
def strip(f0, name, crop=None):
    f0 = max(0, min(n - 8, f0))
    z = v["width"] / 1080
    if crop: crop = [int(c * z) for c in crop]
    vf = (f"crop={crop[2]}:{crop[3]}:{crop[0]}:{crop[1]}," if crop else "scale=540:960,") + "select='lt(n\\,8)',tile=4x2"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{f0 / 30:.4f}", "-i", vid, "-vf", vf, "-frames:v", "1", os.path.join(out, "strips", name)])
for f0, lab in strip_req[:12]: strip(f0, f"{lab}_{f0:05d}.jpg")
for f, cnt, cx, cy in hot:
    w, h = 540, 540; x0 = max(0, min(1080 - w, cx - w // 2)); y0 = max(0, min(1920 - h, cy - h // 2))
    strip(f - 3, f"shimmer_{f:05d}.jpg", (x0, y0, w, h))

# ---------------- 6 fps contact sheets, 6 s each, timestamps on ----------------
cw, ch = 120, 213
for k in range(0, n, 180):
    S = Image.new("RGB", (cw * 9, ch * 4), "black"); d = ImageDraw.Draw(S)
    for j, f in enumerate(range(k, min(n, k + 180), 5)):
        x, y = (j % 9) * cw, (j // 9) * ch
        S.paste(Image.fromarray(Fr[f]).resize((cw, ch)), (x, y))
        d.rectangle([x, y, x + 58, y + 12], fill="black"); d.text((x + 2, y + 1), f"{ts(f)} {f}", fill="yellow")
    S.save(os.path.join(out, "sheets", f"sheet_{k // 30:03d}s.jpg"), quality=85)

verdict = "FAIL" if F_ else "PASS"
R = [f"# QA: {os.path.basename(vid)}", f"**{verdict}** ({len(F_)} fail, {len(W_)} warn)", ""] + [f"- {x}" for x in I_] + [""] \
    + [f"- FAIL {x}" for x in F_] + [f"- WARN {x}" for x in W_] + ["", "Review: every strip in strips/ and every sheet in sheets/ (6 fps) before delivery."]
open(os.path.join(out, "report.md"), "w").write("\n".join(R) + "\n")
json.dump({"verdict": verdict, "fail": F_, "warn": W_, "info": I_, "hotspots": hot}, open(os.path.join(out, "qa.json"), "w"), indent=1)
print("\n".join(R))
sys.exit(1 if F_ else 0)
