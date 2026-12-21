# The Keeper's Last Night, "moving" edition: same edit, captions and audio as compose.py, but every shot is a 2.5D
# camera move. Depth maps (Depth Anything V2, realistic/depth/dNN.png) drive parallax and depth-weighted push-ins,
# and each shot gets life: handheld drift, breathing on close-ups, flickering lanterns, sweeping lighthouse beams,
# rolling water and drifting sea spray. Motion never eases to a stop at a cut (the old version paused at every cut).
# Usage: python3 compose2.py [out.mp4] [first_frame last_frame] [workers]
import sys, math, subprocess, os
import numpy as np, cv2
import compose as C

W, H, FPS, TOTAL = C.W, C.H, C.FPS, C.TOTAL
HERE = C.HERE
DD = f"{HERE}/realistic/depth"

# per shot (index 0..22): par = parallax travel in output px (x, y) for a depth difference of 1;
# df = depth that stays put (subject); dol = depth push (near grows) over the shot; br = breathing; hand = handheld px;
# water = (x0, y0, x1, y1, amp px) in picture fractions; flick = lantern flicker strength; beam = (lx, ly, deg, sweep);
# fog = sea-spray layer alpha
def P(**k):
    d = dict(par=(0, 0), df=0.5, dol=0.0, br=0.0, hand=3.0, water=None, flick=0.0, beam=None, fog=0.0)
    d.update(k); return d
FX = [
    P(par=(70, 0), df=0.35, dol=0.10, hand=2, water=(0, 0.64, 1, 1, 5), beam=(0.30, 0.22, 180, 28), fog=0.05),   # 1
    P(par=(-60, 0), df=0.85, dol=0.07, br=1, flick=0.35),                                                       # 2
    P(par=(55, -10), df=0.85, dol=0.06, br=1, flick=0.5),                                                       # 3
    P(par=(-50, 0), df=0.85, dol=0.08, br=1, flick=0.5),                                                        # 4
    P(par=(80, 0), df=0.45, dol=0.12, hand=7, water=(0.25, 0.45, 1, 1, 7), beam=(0.335, 0.19, 0, 30), fog=0.12), # 5
    P(par=(0, 40), df=0.30, dol=0.08, hand=6, water=(0, 0.80, 1, 1, 5), fog=0.10),                               # 6
    P(par=(-70, 0), df=0.40, dol=0.12, hand=8, water=(0, 0.25, 1, 1, 9), fog=0.14),                              # 7
    P(par=(60, 0), df=0.85, dol=0.10, br=1.6, hand=7, flick=1.0, fog=0.06),                                      # 8
    P(par=(70, 0), df=0.40, dol=0.10, hand=8, water=(0, 0.30, 1, 1, 9), fog=0.14),                               # 9
    P(par=(0, -50), df=0.30, dol=0.06, hand=4, water=(0, 0, 1, 1, 4), fog=0.08),                                 # 10
    P(par=(-50, 0), df=0.70, dol=0.10, hand=5, flick=0.9),                                                       # 11
    P(par=(55, 0), df=0.85, dol=0.10, br=1.6, hand=6, flick=1.0, fog=0.06),                                      # 12
    P(par=(-60, 0), df=0.85, dol=0.14, hand=5, flick=0.55),                                                      # 13
    P(par=(-70, 0), df=0.85, dol=0.10, br=1.6, hand=8, flick=1.0, fog=0.08),                                     # 14
    P(par=(60, 0), df=0.85, dol=0.10, br=1.6, hand=7, flick=1.0, fog=0.08),                                      # 15
    P(par=(0, 30), df=0.60, dol=0.18, hand=6, water=(0, 0.50, 1, 0.88, 6), flick=0.8, fog=0.10),                 # 16
    P(par=(70, 0), df=0.30, dol=0.06, hand=2, water=(0, 0.50, 1, 0.70, 3)),                                      # 17
    P(par=(-60, 0), df=0.85, dol=0.07, br=1),                                                                    # 18
    P(par=(50, 0), df=0.85, dol=0.07, br=1),                                                                     # 19
    P(par=(-25, 0), df=0.80, dol=0.05, br=1),                                                                    # 20
    P(par=(55, 0), df=0.85, dol=0.07, br=1),                                                                     # 21
    P(par=(-60, 0), df=0.60, dol=0.10, br=0.6, hand=3, water=(0, 0.30, 1, 0.62, 3)),                             # 22
    P(par=(50, 0), df=0.30, dol=0.08, hand=2, water=(0, 0.74, 1, 1, 4)),                                         # 23
]

def load_depth(k, shape):
    d = cv2.imread(f"{DD}/d{k:02d}.png", cv2.IMREAD_GRAYSCALE).astype(np.float32) / 255
    d = cv2.resize(d, (shape[1], shape[0]), interpolation=cv2.INTER_LINEAR)
    d = cv2.dilate(d, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25)))  # keep edges on the near object
    return cv2.GaussianBlur(d, (0, 0), 5)
DEP = [load_depth(k, C.imgs[k - 1].shape) for k in range(1, 24)]

# warm lamp masks (for flicker), from the picture itself
def warm_mask(im):
    r, g, b = im[:, :, 0], im[:, :, 1], im[:, :, 2]
    m = np.clip((r - 150) / 80, 0, 1) * np.clip((r - b - 40) / 60, 0, 1) * np.clip((g - 80) / 80, 0, 1)
    return cv2.GaussianBlur(m, (0, 0), 6)[:, :, None]
WARM = [warm_mask(im) if FX[i]["flick"] > 0 else None for i, im in enumerate(C.imgs)]

# drifting spray/fog texture (tileable-ish fractal noise)
rng = np.random.default_rng(3)
def fractal(h, w):
    acc = np.zeros((h, w), np.float32); amp = 1.0
    for sc in (8, 16, 32, 64, 128):
        n = rng.random((max(2, h // sc), max(2, w // sc))).astype(np.float32)
        acc += amp * cv2.resize(n, (w, h), interpolation=cv2.INTER_CUBIC); amp *= 0.55
    acc = (acc - acc.min()) / (acc.max() - acc.min())
    return np.clip((acc - 0.45) * 2.2, 0, 1)
FOG = fractal(H, W * 2)

def noise1(t, seed, speed=1.0):  # smooth 1D noise in -1..1
    return (math.sin(t * 1.7 * speed + seed) * 0.5 + math.sin(t * 2.9 * speed + seed * 2.1) * 0.3
            + math.sin(t * 5.3 * speed + seed * 0.7) * 0.2)

yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

# talking faces: SadTalker-driven frames (talk_paste.py) at 25 fps, starting 0.3 s before the shot's first frame
import functools, glob as _glob
TALK = {i: sorted(_glob.glob(f"{HERE}/realistic/talk/s{i + 1:02d}/f*.jpg")) for i in range(len(C.S))}
@functools.lru_cache(maxsize=6)
def _load_talk(path):
    return cv2.cvtColor(cv2.imread(path), cv2.COLOR_BGR2RGB).astype(np.float32)
def talk_frame(i, f):
    fs = TALK.get(i)
    if not fs: return C.imgs[i]
    t0 = C.S[i][0] / FPS - 0.3
    k = int(round((f / FPS - t0) * 25))
    return _load_talk(fs[min(max(k, 0), len(fs) - 1)])

def ease(u):  # mostly constant speed, a touch of ease; never stops at the cut
    return 0.85 * u + 0.15 * (u * u * (3 - 2 * u)) if 0 <= u <= 1 else u

def view(i, f):
    a, b, z0, z1, c0, c1, _ = C.S[i]
    fx = FX[i]; t = f / FPS
    u = ease((f - a) / max(1, b - a))
    z = min(0.92, z0 + (z1 - z0) * u)
    cx = c0[0] + (c1[0] - c0[0]) * u; cy = c0[1] + (c1[1] - c0[1]) * u
    src = talk_frame(i, f); D = DEP[i]; h, w = src.shape[:2]
    cw = z * w; ch = cw * H / W
    if ch > h: ch = h; cw = ch * W / H
    x0 = min(max(cx * w - cw / 2, 0), w - cw); y0 = min(max(cy * h - ch / 2, 0), h - ch)
    s = W / cw
    # handheld drift + impact shake (output px)
    hx = fx["hand"] * noise1(t, 1.3 + i) + C.shake(t) * 14
    hy = fx["hand"] * 0.8 * noise1(t, 4.1 + i * 0.7) + C.shake(t) * 8
    sx = x0 + (xx - hx) / s; sy = y0 + (yy - hy) / s
    scx, scy = x0 + cw / 2, y0 + ch / 2
    px = fx["par"][0] * (u - 0.5); py = fx["par"][1] * (u - 0.5)
    dol = fx["dol"] * u + 0.006 * fx["br"] * math.sin(t * 2 * math.pi / 3.6 + i)
    mx, my = sx, sy
    for _ in range(2):  # sample depth where we land, refine once
        d = cv2.remap(D, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT) - fx["df"]
        k = 1 - dol * d
        mx = scx + (sx + px * d / s - scx) * k
        my = scy + (sy + py * d / s - scy) * k
    if fx["water"]:
        X0, Y0, X1, Y1, A = fx["water"]
        wm = np.clip(np.minimum.reduce([(my / h - Y0) * 12, (Y1 - my / h) * 12 + (Y1 >= 1) * 99,
                                       (mx / w - X0) * 12 + (X0 <= 0) * 99, (X1 - mx / w) * 12 + (X1 >= 1) * 99]), 0, 1)
        ph = t * 2.2
        dwx = np.sin(my * 0.045 + ph * 1.3) * 0.6 + np.sin(mx * 0.02 + my * 0.03 - ph) * 0.4
        dwy = np.sin(mx * 0.035 - ph * 1.1) * 0.5 + np.sin(my * 0.06 + ph * 1.7) * 0.5
        mx = mx + A * dwx * wm; my = my + A * 0.7 * dwy * wm
    fr = cv2.remap(src, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
    if fx["flick"] > 0:
        wm = cv2.remap(WARM[i], mx.astype(np.float32), my.astype(np.float32), cv2.INTER_LINEAR)[:, :, None]
        n = noise1(t, 7 + i, 4.0) * 0.7 + noise1(t, 2 + i, 9.0) * 0.3
        fr = fr * (1 + fx["flick"] * 0.22 * n * wm)
        glow = cv2.GaussianBlur(wm, (0, 0), 30)[:, :, None] if wm.ndim == 2 else cv2.GaussianBlur(wm[:, :, 0], (0, 0), 30)[:, :, None]
        fr = fr + glow * np.array([255, 170, 70], np.float32) * fx["flick"] * (0.10 + 0.06 * n)
    if fx["beam"]:
        lx, ly, deg, sw = fx["beam"]
        X = (lx * w - x0) * s + hx; Y = (ly * h - y0) * s + hy
        ang = math.radians(deg + sw * math.sin(t * 2 * math.pi / 5.0))
        vx, vy = xx - X, yy - Y; r = np.sqrt(vx * vx + vy * vy) + 1
        cosd = (vx * math.cos(ang) + vy * math.sin(ang)) / r
        cone = np.clip((cosd - 0.93) / 0.07, 0, 1) ** 1.5 * np.clip(r / 60, 0, 1) * np.exp(-r / 1400)
        pulse = 0.75 + 0.25 * math.sin(t * 2 * math.pi / 5.0 * 2)
        fr = fr + (cone * 150 * pulse)[:, :, None] * np.array([1.0, 0.95, 0.8], np.float32)
        core = np.exp(-r / 40) * (0.8 + 0.2 * pulse)
        fr = fr + (core * 160)[:, :, None] * np.array([1.0, 0.92, 0.7], np.float32)
    if fx["fog"] > 0:
        off = int(f * 9) % W
        fg = FOG[:, off:off + W]
        fr = fr + (fg * 255 * fx["fog"])[:, :, None] * np.array([0.8, 0.85, 0.95], np.float32)
    return fr

C.view = view

def render(out, f0, f1):
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
                          "-i", "-", "-c:v", "libx264", "-crf", "16", "-preset", "medium", "-pix_fmt", "yuv420p", out], stdin=subprocess.PIPE)
    for f in range(f0, f1 + 1):
        p.stdin.write(C.frame(f).tobytes())
    p.stdin.close(); p.wait()

if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else f"{HERE}/The_Keepers_Last_Night.mp4"
    f0, f1 = (int(sys.argv[2]), int(sys.argv[3])) if len(sys.argv) > 3 else (0, TOTAL - 1)
    render(out, f0, f1)
    print("wrote", out, f0, f1)
