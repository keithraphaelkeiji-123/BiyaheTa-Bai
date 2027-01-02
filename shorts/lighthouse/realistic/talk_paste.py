# Puts a SadTalker face animation (256 px crop) back into the sharp 2048x1152 still: the motion between the crop's
# first frame and each later frame (optical flow) bends the sharp photo, and only where new detail appears (the open
# mouth, teeth, closed eyelids) the upscaled animated crop is blended in. Writes frames to talk/sNN/fNNNN.jpg (25 fps).
# Usage: python3 talk_paste.py NN path/to/sNN##aNN.mp4
import sys, os, numpy as np, cv2
R = "/home/user/BiyaheTa-Bai/shorts/lighthouse/realistic"
k, vid = int(sys.argv[1]), sys.argv[2]
src = cv2.imread(f"{R}/s{k:02d}.png").astype(np.float32)
cap = cv2.VideoCapture(vid); F = []
while True:
    ok, f = cap.read()
    if not ok: break
    F.append(f.astype(np.float32))
n = 256
if F[0].shape[0] == src.shape[0] and F[0].shape[1] == src.shape[1]:
    # full-picture SadTalker output (its own paste worked): bend the sharp still with the flow measured at 1/2 scale,
    # blend the animated pixels in only where new detail appears
    os.makedirs(f"{R}/talk/s{k:02d}", exist_ok=True)
    h, w = src.shape[:2]; q = 0.5
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    small = lambda im: cv2.cvtColor(cv2.resize(im, None, fx=q, fy=q, interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY).astype(np.uint8)
    G0 = small(F[0]); yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    for i, f in enumerate(F):
        fl = cv2.resize(dis.calc(small(f), G0, None), (w, h), interpolation=cv2.INTER_CUBIC) / q
        w0 = cv2.remap(F[0], xx + fl[:, :, 0], yy + fl[:, :, 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        m = np.clip((cv2.GaussianBlur(np.abs(f - w0).mean(2), (0, 0), 6) - 10) / 18, 0, 1)
        m = cv2.GaussianBlur(m, (0, 0), 8)[:, :, None]
        warped = cv2.remap(src, xx + fl[:, :, 0], yy + fl[:, :, 1], cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
        up = cv2.addWeighted(f, 1.5, cv2.GaussianBlur(f, (0, 0), 2.5), -0.5, 0)
        cv2.imwrite(f"{R}/talk/s{k:02d}/f{i:04d}.jpg", np.clip(warped * (1 - m) + up * m, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 94])
    print(f"shot {k}: full-picture mode, wrote {len(F)} frames"); sys.exit()
# find where the 256 crop sits in the still: template match over scales
g0 = cv2.cvtColor(F[0], cv2.COLOR_BGR2GRAY)
gs = cv2.cvtColor(src, cv2.COLOR_BGR2GRAY)
best = (-1, 0, 0, 0)
for L in range(300, 1400, 10):
    sc = n / L
    small = cv2.resize(gs, None, fx=sc, fy=sc, interpolation=cv2.INTER_AREA)
    if small.shape[0] < n or small.shape[1] < n:
        # crop may extend past the edge: pad
        small = cv2.copyMakeBorder(small, 0, max(0, n - small.shape[0]), 0, max(0, n - small.shape[1]), cv2.BORDER_REPLICATE)
    r = cv2.matchTemplate(small, g0[16:-16, 16:-16], cv2.TM_CCOEFF_NORMED)
    _, mv, _, ml = cv2.minMaxLoc(r)
    if mv > best[0]: best = (mv, L, (ml[0] - 16) / sc, (ml[1] - 16) / sc)
score, L, X, Y = best
print(f"shot {k}: crop {L}px at ({X:.0f},{Y:.0f}) match {score:.3f}, {len(F)} frames")
# work on the crop box in the still (pad the still so boxes past the edge are fine)
P = 600
sp = cv2.copyMakeBorder(src, P, P, P, P, cv2.BORDER_REFLECT)
x0, y0 = int(round(X)) + P, int(round(Y)) + P
box = sp[y0:y0 + L, x0:x0 + L].copy()
yy, xx = np.mgrid[0:L, 0:L].astype(np.float32)
e = np.minimum.reduce([xx, yy, L - 1 - xx, L - 1 - yy]) / (L * 0.12)
feather = np.clip(e, 0, 1)[:, :, None] ** 1.5
dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
G0 = cv2.cvtColor(F[0], cv2.COLOR_BGR2GRAY).astype(np.uint8)
gy, gx = np.mgrid[0:n, 0:n].astype(np.float32)
os.makedirs(f"{R}/talk/s{k:02d}", exist_ok=True)
for i, f in enumerate(F):
    Gi = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY).astype(np.uint8)
    fl = dis.calc(Gi, G0, None)  # for each pixel of frame i: where it was in frame 0
    w0 = cv2.remap(F[0], gx + fl[:, :, 0], gy + fl[:, :, 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    resid = cv2.GaussianBlur(np.abs(f - w0).mean(2), (0, 0), 2.5)
    m = np.clip((resid - 10) / 18, 0, 1)
    m = cv2.GaussianBlur(m, (0, 0), 3)
    flL = cv2.resize(fl, (L, L), interpolation=cv2.INTER_CUBIC) * (L / n)
    warped = cv2.remap(box, xx + flL[:, :, 0], yy + flL[:, :, 1], cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
    up = cv2.resize(f, (L, L), interpolation=cv2.INTER_CUBIC)
    up = cv2.addWeighted(up, 1.6, cv2.GaussianBlur(up, (0, 0), 2.0), -0.6, 0)  # crisp up the low-res detail a bit
    mL = cv2.resize(m, (L, L), interpolation=cv2.INTER_LINEAR)[:, :, None]
    face = warped * (1 - mL) + up * mL
    out = sp.copy()
    out[y0:y0 + L, x0:x0 + L] = box * (1 - feather) + face * feather
    cv2.imwrite(f"{R}/talk/s{k:02d}/f{i:04d}.jpg", np.clip(out[P:-P, P:-P], 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 94])
print("wrote", len(F), "frames")
