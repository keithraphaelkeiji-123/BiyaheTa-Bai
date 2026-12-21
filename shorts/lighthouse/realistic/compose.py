# The Keeper's Last Night (realistic edition): composes the 23 Higgsfield stills into the film.
# Per shot: a slow camera move (zoom/pan), crossfades, rain and lightning in the storm, shakes on the impacts, the lamp
# dying, a white flash into dawn, letterbox bars, speaker-coloured word subtitles and the end title; audio = ../audio/mix.wav.
# Usage: python3 compose.py [out.mp4] [first_frame last_frame]   (frames at 30 fps, 2130 total)
import json, subprocess, sys, math
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont

W, H, FPS, TOTAL = 1080, 1920, 30, 2130
HERE = "/home/user/BiyaheTa-Bai/shorts/lighthouse"
OUT = sys.argv[1] if len(sys.argv) > 1 else f"{HERE}/The_Keepers_Last_Night.mp4"
F0, F1 = (int(sys.argv[2]), int(sys.argv[3])) if len(sys.argv) > 3 else (0, TOTAL - 1)

# shot: (start frame, end frame, zoom0, zoom1, (cx0, cy0), (cx1, cy1), storm rain 0..1)
# zoom = fraction of the picture's width on screen; centre in 0..1 picture coordinates
S = [
    (0, 110, 1.00, 0.80, (0.45, 0.60), (0.38, 0.40), 0.2),   # 1 the lighthouse at night: crane up to the lamp
    (110, 180, 0.92, 0.76, (0.55, 0.45), (0.55, 0.40), 0.0),  # 2 Ada at the glass
    (180, 325, 1.00, 0.84, (0.55, 0.50), (0.45, 0.42), 0.0),  # 3 packing the suitcase
    (325, 432, 0.88, 0.74, (0.55, 0.48), (0.60, 0.40), 0.0),  # 4 "one more night, old girl"
    (432, 490, 1.00, 0.86, (0.50, 0.55), (0.55, 0.45), 1.0),  # 5 the storm hits
    (490, 548, 0.95, 0.80, (0.50, 0.60), (0.50, 0.35), 1.0),  # 6 the red flare
    (548, 606, 1.00, 0.80, (0.50, 0.50), (0.50, 0.45), 1.0),  # 7 the ship driven at the rocks
    (606, 656, 0.84, 0.72, (0.50, 0.42), (0.52, 0.36), 1.0),  # 8 "Turn away! Turn!"
    (656, 735, 0.90, 0.82, (0.40, 0.50), (0.60, 0.50), 1.0),  # 9 the wind won't let it turn
    (735, 840, 0.76, 0.96, (0.50, 0.45), (0.50, 0.55), 0.8),  # 10 the Needle from above
    (840, 960, 0.92, 0.74, (0.50, 0.55), (0.50, 0.45), 0.6),  # 11 the glass smashes, the lamp dies
    (960, 1030, 0.86, 0.72, (0.50, 0.45), (0.50, 0.38), 0.5), # 12 "Not tonight"
    (1030, 1080, 0.92, 0.74, (0.55, 0.50), (0.55, 0.45), 0.0),# 13 she grabs the lantern
    (1080, 1150, 0.96, 0.80, (0.50, 0.55), (0.50, 0.45), 1.0),# 14 running down the jetty
    (1150, 1225, 0.92, 0.76, (0.50, 0.50), (0.50, 0.38), 1.0),# 15 "Follow the light!"
    (1225, 1335, 1.00, 0.74, (0.50, 0.60), (0.50, 0.55), 1.0),# 16 through the Needle
    (1335, 1450, 0.80, 1.00, (0.50, 0.55), (0.50, 0.50), 0.4),# 17 into the calm cove
    (1450, 1595, 0.92, 0.78, (0.50, 0.50), (0.50, 0.42), 0.0),# 18 dawn: the captain rows ashore
    (1595, 1730, 0.86, 0.72, (0.50, 0.45), (0.50, 0.38), 0.0),# 19 "Forty years ago..."
    (1730, 1785, 0.82, 0.68, (0.50, 0.42), (0.50, 0.36), 0.0),# 20 "Tommy?"
    (1785, 1915, 0.96, 0.84, (0.50, 0.45), (0.50, 0.40), 0.0),# 21 "So I came to take you home"
    (1915, 2040, 1.00, 0.84, (0.50, 0.55), (0.50, 0.50), 0.0),# 22 rowing out together
    (2040, 2130, 0.82, 1.00, (0.50, 0.60), (0.50, 0.50), 0.0),# 23 the ship into the sunrise
]
XF = 8  # crossfade frames
STRIKES = [15.5, 19.0, 23.6, 27.2, 32.4, 33.3, 36.6, 41.9, 45.4]
KICKS = [(15.68, 1.0), (29.05, 1.0), (44.87, 0.9), (45.47, 0.6)]
T_DIES, FLASH = 31.62, 1450
WHO_COL = {"N": (255, 255, 255), "ADA": (255, 210, 122), "CAP": (168, 212, 255)}
CAPS = json.load(open("/home/user/BiyaheTa-Bai/shorts/studio/src/videos/lighthouse/captions.json"))

imgs = [cv2.cvtColor(cv2.imread(f"{HERE}/realistic/s{k:02d}.png"), cv2.COLOR_BGR2RGB).astype(np.float32) for k in range(1, 24)]
glide = lambda u: (lambda x: x * x * (3 - 2 * x))(min(1.0, max(0.0, u)))

def shake(t):
    a = 0.0
    for t0, g in KICKS:
        n = (t - t0) * FPS
        if 0 <= n < 9: a += g * (1 if int(n) % 2 == 0 else -1) * (1 - n / 9) ** 1.5
    return a

def view(i, f):
    a, b, z0, z1, c0, c1, _ = S[i]
    u = glide((f - a) / max(1, b - a + XF))
    z = z0 + (z1 - z0) * u
    cx = c0[0] + (c1[0] - c0[0]) * u; cy = c0[1] + (c1[1] - c0[1]) * u
    src = imgs[i]; h, w = src.shape[:2]
    cw = z * w; ch = cw * H / W
    if ch > h: ch = h; cw = ch * W / H
    x0 = min(max(cx * w - cw / 2, 0), w - cw); y0 = min(max(cy * h - ch / 2, 0), h - ch)
    sk = shake(f / FPS) * 14
    s = W / cw
    M = np.float32([[s, 0, -x0 * s + sk], [0, s, -y0 * s + sk * 0.6]])
    return cv2.warpAffine(src, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)

# rain: 6 pre-drawn streak layers, scrolled diagonally
rng = np.random.default_rng(7)
RAIN = []
for k in range(6):
    m = np.zeros((H, W), np.float32)
    for _ in range(420):
        x, y, L = rng.uniform(0, W), rng.uniform(0, H), rng.uniform(40, 120)
        cv2.line(m, (int(x), int(y)), (int(x - L * 0.25), int(y + L)), float(rng.uniform(0.25, 0.7)), 2, cv2.LINE_AA)
    RAIN.append(cv2.GaussianBlur(m, (3, 3), 0))

def bolt(t):
    a = 0.0
    for s in STRIKES:
        k = (t - s) * FPS
        if 0 <= k < 9: a = max(a, 1 if k < 2 else 0.35 if k < 3 else 0.8 if k < 5 else 0.8 * (1 - (k - 5) / 4))
    return a

FONT = "/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf"
TFONT = "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"
_cap = {}
def cap_img(text, who):
    key = (text, who)
    if key not in _cap:
        f = ImageFont.truetype(FONT, 62)
        im = Image.new("RGBA", (W, 140), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        tw = d.textlength(text, font=f)
        d.text(((W - tw) / 2 + 0, 34 + 3), text, font=f, fill=(0, 0, 0, 115), stroke_width=7, stroke_fill=(0, 0, 0, 115))
        d.text(((W - tw) / 2, 34), text, font=f, fill=WHO_COL.get(who, (255, 255, 255)) + (255,), stroke_width=7, stroke_fill=(0, 0, 0, 255))
        _cap[key] = np.asarray(im).astype(np.float32) / 255
    return _cap[key]
def title_img():
    im = Image.new("RGBA", (W, 300), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for txt, y, sz in (("THE KEEPER'S", 40, 64), ("LAST NIGHT", 120, 104)):
        f = ImageFont.truetype(TFONT, sz); tw = d.textlength(txt, font=f)
        d.text(((W - tw) / 2, y), txt, font=f, fill=(255, 244, 220, 255), stroke_width=4, stroke_fill=(20, 12, 10, 200))
    return np.asarray(im).astype(np.float32) / 255
TITLE = title_img()
def over(fr, rgba, y, alpha=1.0):
    h = rgba.shape[0]; a = rgba[:, :, 3:4] * alpha
    fr[y:y + h] = fr[y:y + h] * (1 - a) + rgba[:, :, :3] * 255 * a

yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
VIG = (1 - 0.38 * np.clip((((xx - W / 2) / (W * 0.62)) ** 2 + ((yy - H / 2) / (H * 0.62)) ** 2) - 0.35, 0, 1))[:, :, None]

def frame(f):
    t = f / FPS
    i = next(k for k, s in enumerate(S) if s[0] <= f < s[1]) if f < TOTAL else len(S) - 1
    fr = view(i, f)
    # crossfade from the previous shot over the first XF frames
    if i > 0 and f < S[i][0] + XF and f != FLASH:
        k = (f - S[i][0] + 1) / (XF + 1)
        fr = fr * k + view(i - 1, f) * (1 - k)
    rain = S[i][6]
    if i == 10 and t > T_DIES - 0.3: fr *= 1 - 0.55 * glide((t - T_DIES + 0.3) / 0.6)  # the lamp dies
    if 4 <= i <= 16:
        b = bolt(t)
        if b > 0: fr = fr * (1 + 0.9 * b) + np.array([40, 46, 70], np.float32) * b
    if rain > 0:
        r = np.roll(RAIN[f % 6], (f * 37) % H, axis=0)
        fr = fr + (r * 150 * rain)[:, :, None] * np.array([0.85, 0.9, 1.0], np.float32)
    if FLASH <= f < FLASH + 5: fr = fr + 255 * [1, 0.8, 0.55, 0.3, 0.12][f - FLASH]
    fr = fr * VIG
    fr += rng.normal(0, 4.0, (H // 2, W // 2, 1)).astype(np.float32).repeat(2, 0).repeat(2, 1)  # film grain
    fr[:96] = 0; fr[H - 96:] = 0  # letterbox
    tc = t + 0.08
    c = next((c for c in CAPS if c["a"] - 0.09 <= tc < c["b"] + 0.08), None)
    if c and f < 2060: over(fr, cap_img(c["t"], c.get("who", "N")), int(0.72 * H) - 70)
    if f >= 2067: over(fr, TITLE, int(0.27 * H), min(1.0, (f - 2067) / 24))
    return np.clip(fr, 0, 255).astype(np.uint8)

if __name__ == "__main__":
    tmp = OUT.replace(".mp4", "_video.mp4")
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                          "-c:v", "libx264", "-crf", "18", "-preset", "slow", "-pix_fmt", "yuv420p", tmp], stdin=subprocess.PIPE)
    for f in range(F0, F1 + 1):
        p.stdin.write(frame(f).tobytes())
        if f % 150 == 0: print("frame", f, flush=True)
    p.stdin.close(); p.wait()
    if (F0, F1) == (0, TOTAL - 1):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-i", f"{HERE}/audio/mix.wav", "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy",
                        "-af", "alimiter=limit=0.84:level=disabled:attack=1:release=50", "-c:a", "aac", "-b:a", "192k", "-shortest", OUT], check=True)
        print("wrote", OUT)
