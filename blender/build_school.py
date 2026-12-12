"""
Build the school set: a Roblox-style classroom ("Biyahe Academy").

    .venv/bin/python blender/textures_school.py    # once, makes the school textures
    .venv/bin/python blender/build_school.py       -> web/src/scenes/school.glb + blender/out/school.blend

Layout (Blender: X right/left, -Y = toward the chalkboard, Z up; Three.js: x, y=z, z=-y).
Room: x -20..20, y -15..15, height 13. Chalkboard on the front wall (y = -15), so seated
students face -Y, which is the characters' default facing (+Z in Three.js).
Student desks: columns x = -5.6, 0, 5.6; rows y = -4, 3, 10; the seat is 2.4 behind each desk.
The set is exported at the origin; shots place it where they want it.
"""
import os
import sys

import bpy  # noqa: I001
import bmesh
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_playground as bp  # noqa: E402  (reuse mat/box/cyl/plane helpers)

ROOT = os.path.dirname(HERE)
W, D, H = 40.0, 30.0, 13.0
DESK_X = (-5.6, 0.0, 5.6)
DESK_Y = (-4.0, 3.0, 10.0)


def quad(name, corners, material, uv=((0, 0), (1, 0), (1, 1), (0, 1))):
    """A textured quad from 4 corners (counter-clockwise as seen from the front)."""
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new(c) for c in corners])
    layer = bm.loops.layers.uv.new("UVMap")
    for loop, t in zip(f.loops, uv):
        loop[layer].uv = t
    return bp.obj_from_bm(name, bm, material)


def wall_decal(name, x0, x1, z0, z1, y, material, facing="+y"):
    """Decal on the front (y=-15, facing +y) or back wall (facing -y), or side walls (x faces)."""
    # winding sets the face normal toward the room; u runs left-to-right as seen from inside
    if facing == "+y":
        return quad(name, [(x1, y, z0), (x0, y, z0), (x0, y, z1), (x1, y, z1)], material)
    return quad(name, [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], material)


def side_decal(name, y0, y1, z0, z1, x, material, facing="+x"):
    if facing == "+x":  # on the left wall, seen from inside (+x)
        return quad(name, [(x, y0, z0), (x, y1, z0), (x, y1, z1), (x, y0, z1)], material)
    return quad(name, [(x, y1, z0), (x, y0, z0), (x, y0, z1), (x, y1, z1)], material)


def room():
    floor = bp.mat("SchoolFloor", albedo="school_floor.jpg", normal="school_floor_normal.jpg", rough_map="school_floor_rough.jpg")
    bp.plane("ClassFloor", (W, D), 0.0, floor, 16.0)
    ceil = bp.mat("Ceiling", albedo="school_ceiling.jpg", rough=0.9)
    quad("ClassCeiling", [(-W / 2, -D / 2, H), (-W / 2, D / 2, H), (W / 2, D / 2, H), (W / 2, -D / 2, H)], ceil,
         uv=((0, 0), (0, D / 8), (W / 8, D / 8), (W / 8, 0)))
    wall = bp.mat("WallCream", color="#efe6d2", rough=0.85)
    wains = bp.mat("Wainscot", color="#3f7f8f", rough=0.6)
    trim = bp.mat("Trim", color="#f7f4ec", rough=0.5)
    t = 0.6
    # front, back and left walls are solid; the right wall (x = +20) has three big windows
    bp.box("WallFront", (W, t, H), (0, -D / 2 - t / 2, H / 2), wall)
    bp.box("WallBack", (W, t, H), (0, D / 2 + t / 2, H / 2), wall)
    bp.box("WallLeft", (t, D, H), (-W / 2 - t / 2, 0, H / 2), wall)
    xr = W / 2 + t / 2
    bp.box("WallRightLow", (t, D, 3.5), (xr, 0, 1.75), wall)
    bp.box("WallRightHigh", (t, D, 3.0), (xr, 0, 11.5), wall)
    windows = [(-11, -4), (-2.5, 4.5), (6, 13)]
    edges = [-D / 2] + [v for w in windows for v in w] + [D / 2]
    for a, b in zip(edges[0::2], edges[1::2]):
        bp.box("WallRightPillar", (t, b - a, 6.5), (xr, (a + b) / 2, 6.75), wall)
    glass = bp.mat("Glass", color="#cfe8ff", rough=0.05)
    glass.blend_method = "BLEND" if hasattr(glass, "blend_method") else None
    glass.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = 0.12
    for a, b in windows:
        g = bp.box("WindowGlass", (0.06, b - a, 6.5), (xr, (a + b) / 2, 6.75), glass)
        g["no_shadow"] = True
        for z in (3.55, 9.95):
            bp.box("WindowSill", (t + 0.3, b - a, 0.15), (xr, (a + b) / 2, z), trim)
        bp.box("WindowMullion", (t + 0.1, 0.18, 6.5), (xr, (a + b) / 2, 6.75), trim)
        bp.box("WindowBar", (t + 0.1, b - a, 0.15), (xr, (a + b) / 2, 7.4), trim)
    # wainscot band and chair rail on the inner faces
    for name, size, loc in (("Front", (W, 0.1, 4.0), (0, -D / 2 + 0.05, 2.0)), ("Back", (W, 0.1, 4.0), (0, D / 2 - 0.05, 2.0)),
                            ("Left", (0.1, D, 4.0), (-W / 2 + 0.05, 0, 2.0)), ("Right", (0.1, D, 3.5), (W / 2 - 0.05, 0, 1.75))):
        bp.box("Wainscot" + name, size, loc, wains)
    for name, size, loc in (("Front", (W, 0.25, 0.25), (0, -D / 2 + 0.12, 4.05)), ("Back", (W, 0.25, 0.25), (0, D / 2 - 0.12, 4.05)),
                            ("Left", (0.25, D, 0.25), (-W / 2 + 0.12, 0, 4.05))):
        bp.box("ChairRail" + name, size, loc, trim)
    # ceiling light panels (emissive, so they bloom)
    light = bpy.data.materials.new("LightPanel")
    light.use_nodes = True
    pb = light.node_tree.nodes["Principled BSDF"]
    pb.inputs["Base Color"].default_value = (1, 1, 1, 1)
    pb.inputs["Emission Color"].default_value = (1.0, 0.97, 0.9, 1)
    pb.inputs["Emission Strength"].default_value = 3.0
    for x in (-10, 0, 10):
        for y in (-6, 6):
            bp.box("CeilingLight", (6, 2.4, 0.15), (x, y, H - 0.08), light)


def front_wall():
    y = -D / 2 + 0.02
    board = bp.mat("Chalkboard", albedo="school_chalkboard.jpg", rough=0.9)
    wood = bp.mat("SchoolWood", albedo="school_wood.jpg", rough=0.6)
    wall_decal("Chalkboard", -9, 9, 4.5, 10.5, y + 0.2, board)
    bp.box("BoardFrameTop", (18.6, 0.3, 0.3), (0, y + 0.15, 10.65), wood)
    bp.box("BoardFrameBottom", (18.6, 0.6, 0.3), (0, y + 0.3, 4.35), wood)
    for x in (-9.15, 9.15):
        bp.box("BoardFrameSide", (0.3, 0.3, 6.6), (x, y + 0.15, 7.5), wood)
    clock = bp.mat("Clock", albedo="school_clock.jpg", rough=0.4)
    wall_decal("Clock", -1.1, 1.1, 10.85, 13.05 - 0.2, y + 0.05, clock)
    # teacher's desk and chair
    bp.box("TeacherDeskTop", (7, 3.2, 0.3), (-11, -10, 3.0), wood)
    bp.box("TeacherDeskBody", (6.6, 2.8, 2.85), (-11, -10, 1.45), bp.mat("DeskPanel", color="#8a5a32", rough=0.6))
    bp.ico("Apple", (-9.0, -10.3, 3.45), 0.3, bp.mat("Apple", color="#d22b2b", rough=0.35))
    for i, col in enumerate(("#2f6fb5", "#e2502c", "#3a9d5d")):
        bp.box("Book", (1.6, 1.1, 0.3), (-13, -10.2, 3.3 + i * 0.3), bp.mat("Book" + col, color=col, rough=0.6), rot_z=0.2 * i)


def desks():
    wood = bp.mat("SchoolWood")
    metal = bp.mat("DeskMetal", color="#5b6068", rough=0.35)
    seat = bp.mat("ChairPlastic", color="#2f6fb5", rough=0.4)
    for x in DESK_X:
        for y in DESK_Y:
            bp.box("DeskTop", (4.2, 2.4, 0.2), (x, y, 2.9), wood, bevel=0.04)
            for dx in (-1.9, 1.9):
                for dy in (-1.0, 1.0):
                    bp.cyl("DeskLeg", (x + dx, y + dy, 0), (x + dx, y + dy, 2.8), 0.08, metal, segs=8)
            cy = y + 2.4  # chair behind the desk
            bp.box("ChairSeat", (2.4, 2.2, 0.2), (x, cy, 1.4), seat, bevel=0.05)
            bp.box("ChairBack", (2.4, 0.2, 2.0), (x, cy + 1.1, 2.7), seat, bevel=0.05)
            for dx in (-1.0, 1.0):
                for dy in (-0.9, 0.9):
                    bp.cyl("ChairLeg", (x + dx, cy + dy, 0), (x + dx, cy + dy, 1.35), 0.07, metal, segs=8)


def side_and_back_walls():
    xl = -W / 2 + 0.12
    side_decal("CorkBoard", -1.5, 6.5, 5.0, 9.0, xl, bp.mat("Cork", albedo="school_cork.jpg", rough=0.9))
    side_decal("Poster", 9.0, 11.6, 5.0, 8.6, xl, bp.mat("Poster", albedo="school_poster.jpg", rough=0.6))
    door = bp.mat("DoorWood", albedo="school_wood.jpg", rough=0.6)
    side_decal("Door", -12.0, -7.5, 0.02, 8.5, xl, door)
    bp.box("DoorWindow", (0.08, 1.6, 2.4), (xl + 0.02, -9.75, 6.2), bp.mat("Glass"))
    bp.box("DoorKnob", (0.4, 0.3, 0.3), (xl + 0.2, -8.2, 4.0), bp.mat("DeskMetal"))
    # lockers along the back wall, one texture per locker door
    lock = bp.mat("Locker", albedo="school_locker.jpg", rough=0.45)
    yb = D / 2 - 0.9
    n, lw = 12, 1.8
    x0 = -n * lw / 2
    bp.box("LockerBody", (n * lw + 0.2, 1.6, 7.2), (0, D / 2 - 0.8, 3.6), bp.mat("LockerBody", color="#24578f", rough=0.45))
    for i in range(n):
        wall_decal("LockerDoor", x0 + i * lw + 0.05, x0 + (i + 1) * lw - 0.05, 0.1, 7.1, yb - 0.71, lock, facing="-y")
    banner = bp.mat("Banner", albedo="school_banner.jpg", rough=0.7)
    wall_decal("Banner", -10, 10, 8.6, 10.6, D / 2 - 0.05, banner, facing="-y")
    bp.box("TrashCan", (1.4, 1.4, 2.0), (17.5, -12.5, 1.0), bp.mat("TrashCan", color="#3b3f46", rough=0.5))


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bp.MATS.clear()
    room()
    front_wall()
    desks()
    side_and_back_walls()
    out = os.path.join(ROOT, "web", "src", "scenes", "school.glb")
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_image_format="AUTO", export_extras=True)
    os.makedirs(os.path.join(HERE, "out"), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(relative_remap=True, filepath=os.path.join(HERE, "out", "school.blend"))
    print("Exported", out)


if __name__ == "__main__":
    build()
