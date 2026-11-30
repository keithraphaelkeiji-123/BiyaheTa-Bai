"""Shared R6 body + clothing-atlas layout (used by textures.py and the Blender builders).

Blender axes: X = character's left, -Y = front (faces the camera in Three.js), Z = up.
Sizes are in studs. Each of the 6 faces of each body part gets its own rectangle
in a 2048x2048 clothing atlas, like a Roblox shirt/pants template.
"""

P = 200          # atlas pixels per stud
PAD = 24         # bleed between regions
ATLAS = 2048

PARTS = {
    "Torso": (2.0, 1.0, 2.0),
    "LeftArm": (1.0, 1.0, 2.0),
    "RightArm": (1.0, 1.0, 2.0),
    "LeftLeg": (1.0, 1.0, 2.0),
    "RightLeg": (1.0, 1.0, 2.0),
}
FACES = ["front", "back", "left", "right", "top", "bottom"]


def face_size(part, face):
    sx, sy, sz = PARTS[part]
    if face in ("front", "back"):
        return sx, sz
    if face in ("left", "right"):
        return sy, sz
    return sx, sy


def _pack():
    rects = []
    for part in PARTS:
        for face in FACES:
            w, h = face_size(part, face)
            rects.append((part, face, int(w * P), int(h * P)))
    rects.sort(key=lambda r: -r[3])  # tallest first (shelf packing)
    out, x, y, row_h = {}, PAD, PAD, 0
    for part, face, w, h in rects:
        if x + w + PAD > ATLAS:
            x, y, row_h = PAD, y + row_h + PAD, 0
        out[(part, face)] = (x, y, w, h)
        x += w + PAD
        row_h = max(row_h, h)
    assert y + row_h <= ATLAS, "atlas overflow"
    return out


RECTS = _pack()   # (part, face) -> (x, y, w, h) in image pixels, y down


def face_ab(face, p, half):
    """Position p (part-local, centred) -> (a, b) in 0..1 across the face, a = image right, b = image up."""
    x, y, z = p
    hx, hy, hz = half
    if face == "front":
        return (x + hx) / (2 * hx), (z + hz) / (2 * hz)
    if face == "back":
        return (hx - x) / (2 * hx), (z + hz) / (2 * hz)
    if face == "left":    # +X side
        return (y + hy) / (2 * hy), (z + hz) / (2 * hz)
    if face == "right":   # -X side
        return (hy - y) / (2 * hy), (z + hz) / (2 * hz)
    if face == "top":
        return (x + hx) / (2 * hx), (y + hy) / (2 * hy)
    return (x + hx) / (2 * hx), (hy - y) / (2 * hy)  # bottom


def face_from_normal(n):
    x, y, z = n
    ax = max(abs(x), abs(y), abs(z))
    if ax == abs(z):
        return "top" if z > 0 else "bottom"
    if ax == abs(y):
        return "back" if y > 0 else "front"
    return "left" if x > 0 else "right"


def atlas_uv(part, face, a, b):
    x, y, w, h = RECTS[(part, face)]
    a = min(max(a, 0.0), 1.0)
    b = min(max(b, 0.0), 1.0)
    return (x + a * w) / ATLAS, 1.0 - (y + (1.0 - b) * h) / ATLAS
