"""
Build the playground set (flagstone plaza, play tower, tube slide, trees, houses).

    .venv/bin/python blender/build_playground.py   -> web/src/scenes/playground.glb + blender/out/playground.blend

Layout (Blender: X right-left, -Y toward the camera, Z up): the character stands at
the origin facing -Y; the playground fills the background between Y=+7 and Y=+20.
"""
import math
import os
import random

import bpy  # noqa: I001
import bmesh
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
TEX = os.path.join(HERE, "textures")
rnd = random.Random(4)


def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c] + [1.0]


MATS = {}


def mat(name, color=None, rough=0.45, albedo=None, normal=None, rough_map=None, double=False):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = not double
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = rough
    if color:
        b.inputs["Base Color"].default_value = srgb(color)
    if albedo:
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(os.path.join(TEX, albedo), check_existing=True)
        nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
    if normal:
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(os.path.join(TEX, normal), check_existing=True)
        t.image.colorspace_settings.name = "Non-Color"
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nt.links.new(t.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], b.inputs["Normal"])
    if rough_map:
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(os.path.join(TEX, rough_map), check_existing=True)
        t.image.colorspace_settings.name = "Non-Color"
        nt.links.new(t.outputs["Color"], b.inputs["Roughness"])
    MATS[name] = m
    return m


def obj_from_bm(name, bm, material, smooth=False):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(material)
    for p in me.polygons:
        p.use_smooth = smooth
    return ob


def box(name, size, loc, material, rot_z=0.0, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    if bevel:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect="EDGES", profile=0.5)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=__import__("mathutils").Matrix.Rotation(rot_z, 3, "Z"))
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(loc))
    return obj_from_bm(name, bm, material, smooth=bool(bevel))


def cyl(name, p0, p1, r, material, segs=20):
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r, radius2=r, depth=d.length)
    q = Vector((0, 0, 1)).rotation_difference(d.normalized())
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=q.to_matrix())
    bmesh.ops.translate(bm, verts=bm.verts, vec=(p0 + p1) / 2)
    return obj_from_bm(name, bm, material, smooth=True)


def ico(name, loc, r, material, sub=2, squash=1.0):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    for v in bm.verts:
        v.co.z *= squash
        v.co += Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * r * 0.06
        v.co += Vector(loc)
    return obj_from_bm(name, bm, material, smooth=True)


def plane(name, size, z, material, uv_scale):
    bm = bmesh.new()
    sx, sy = size
    vs = [bm.verts.new((x, y, z)) for x, y in ((-sx / 2, -sy / 2), (sx / 2, -sy / 2), (sx / 2, sy / 2), (-sx / 2, sy / 2))]
    f = bm.faces.new(vs)
    uv = bm.loops.layers.uv.new("UVMap")
    for loop in f.loops:
        loop[uv].uv = (loop.vert.co.x / uv_scale, loop.vert.co.y / uv_scale)
    return obj_from_bm(name, bm, material)


# ---------------------------------------------------------------- set pieces
def ground():
    flag = mat("Flagstone", albedo="flagstone_albedo.jpg", normal="flagstone_normal.jpg", rough_map="flagstone_rough.jpg")
    grass = mat("Grass", albedo="grass_albedo.jpg", normal="grass_normal.jpg", rough=0.95)
    plane("Plaza", (56, 56), 0.0, flag, 11.0).location.y = 8
    plane("Lawn", (420, 420), -0.04, grass, 9.0)
    curb = mat("Concrete", color="#bdb8ae", rough=0.85)
    for (sx, sy, x, y) in ((56.8, 0.4, 0, -20.2), (56.8, 0.4, 0, 36.2), (0.4, 56.8, -28.2, 8), (0.4, 56.8, 28.2, 8)):
        box("Curb", (sx, sy, 0.25), (x, y, 0.1), curb)


def tower(cx, cy, deck_z, size, post_col, deck_col, rail_col, roof_col, open_sides=()):
    post = mat("Post" + post_col, color=post_col, rough=0.35)
    deck = mat("Deck" + deck_col, color=deck_col, rough=0.4)
    rail = mat("Rail" + rail_col, color=rail_col, rough=0.35)
    roof = mat("Roof" + roof_col, color=roof_col, rough=0.4)
    h = size / 2
    corners = [(cx - h, cy - h), (cx + h, cy - h), (cx + h, cy + h), (cx - h, cy + h)]
    top = deck_z + 6.5
    for x, y in corners:
        cyl("Post", (x, y, 0), (x, y, top), 0.32, post)
        cyl("PostCap", (x, y, top), (x, y, top + 0.25), 0.4, post)
    box("Deck", (size + 0.6, size + 0.6, 0.35), (cx, cy, deck_z), deck, bevel=0.06)
    # railings on each side, unless that side is open (stairs/slide)
    sides = {"front": (corners[0], corners[1]), "right": (corners[1], corners[2]),
             "back": (corners[2], corners[3]), "left": (corners[3], corners[0])}
    for name, (a, b) in sides.items():
        if name in open_sides:
            continue
        for z in (deck_z + 1.3, deck_z + 2.7):
            cyl("Rail", (a[0], a[1], z), (b[0], b[1], z), 0.13, rail)
        n = 7
        for i in range(1, n):
            t = i / n
            x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
            cyl("Baluster", (x, y, deck_z + 0.15), (x, y, deck_z + 2.7), 0.075, rail, segs=10)
    # roof: four-sided pyramid
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=h * 1.65, radius2=0.05, depth=3.2)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=__import__("mathutils").Matrix.Rotation(math.pi / 4, 3, "Z"))
    bmesh.ops.translate(bm, verts=bm.verts, vec=(cx, cy, top + 1.75))
    obj_from_bm("Roof", bm, roof)
    box("RoofBand", (size + 1.2, size + 1.2, 0.3), (cx, cy, top + 0.2), roof, bevel=0.05)


def stairs(x, y0, deck_z, width, step_col, rail_col):
    step = mat("Step" + step_col, color=step_col, rough=0.4)
    rail = mat("Rail" + rail_col, color=rail_col, rough=0.35)
    n = int(deck_z / 0.5)
    run = 0.7
    for i in range(n):
        z = deck_z - (i + 1) * 0.5
        y = y0 - (i + 0.5) * run
        box("Step", (width, run + 0.05, 0.18), (x, y, z + 0.4), step, bevel=0.03)
    for sx in (-1, 1):
        xx = x + sx * (width / 2 + 0.1)
        cyl("Handrail", (xx, y0, deck_z + 2.2), (xx, y0 - n * run, 2.0), 0.12, rail)
        cyl("Stringer", (xx, y0, deck_z), (xx, y0 - n * run, 0.0), 0.16, rail)
        cyl("HandPost", (xx, y0 - n * run, 0), (xx, y0 - n * run, 2.0), 0.12, rail)


def tube_slide(points, radius, col):
    m = mat("Slide", color=col, rough=0.3, double=True)
    cu = bpy.data.curves.new("SlidePath", "CURVE")
    cu.dimensions = "3D"
    sp = cu.splines.new("NURBS")
    sp.points.add(len(points) - 1)
    for p, co in zip(sp.points, points):
        p.co = (*co, 1.0)
    sp.order_u = 4
    sp.use_endpoint_u = True
    sp.resolution_u = 24
    cu.bevel_depth = radius
    cu.bevel_resolution = 10
    ob = bpy.data.objects.new("Slide", cu)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.convert(target="MESH")
    ob = bpy.context.active_object
    ob.data.materials.clear()
    ob.data.materials.append(m)
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


def tree(x, y, s):
    bark = mat("Bark", color="#6b4a2e", rough=0.9)
    leaf_cols = ["#3e8a36", "#4d9a3c", "#357d31"]
    cyl("Trunk", (x, y, 0), (x, y, 5 * s), 0.45 * s, bark, segs=10)
    for i in range(4):
        lm = mat("Leaves" + str(i % 3), color=leaf_cols[i % 3], rough=0.85)
        ox, oy = rnd.uniform(-1.3, 1.3) * s, rnd.uniform(-1.3, 1.3) * s
        ico("Leaves", (x + ox, y + oy, (6 + rnd.uniform(0, 2)) * s), rnd.uniform(2.2, 2.9) * s, lm, sub=2, squash=0.85)


def bench(x, y, rot):
    wood = mat("Wood", color="#9a6a3f", rough=0.7)
    metal = mat("Metal", color="#2b2d31", rough=0.4)
    import mathutils
    R = mathutils.Matrix.Rotation(rot, 3, "Z")
    def P(dx, dy, dz):
        v = R @ Vector((dx, dy, dz))
        return (x + v.x, y + v.y, v.z)
    for dy in (-0.35, 0.0, 0.35):
        box("Plank", (5, 0.3, 0.15), P(0, dy, 1.6), wood, rot_z=rot, bevel=0.03)
    for dz in (2.3, 2.75):
        box("BackPlank", (5, 0.15, 0.3), P(0, 0.6, dz), wood, rot_z=rot, bevel=0.03)
    for dx in (-2.1, 2.1):
        box("Leg", (0.2, 1.2, 1.6), P(dx, 0.1, 0.8), metal, rot_z=rot)


def lamp(x, y):
    metal = mat("Metal", color="#2b2d31", rough=0.4)
    glass = mat("LampGlass", color="#fff3d6", rough=0.2)
    cyl("LampPole", (x, y, 0), (x, y, 9), 0.18, metal, segs=12)
    box("LampHead", (0.9, 0.9, 1.1), (x, y, 9.5), glass, bevel=0.08)
    box("LampTop", (1.2, 1.2, 0.2), (x, y, 10.1), metal)


def house(x, y, w, d, h, wall, roof_col):
    wm = mat("Wall" + wall, color=wall, rough=0.85)
    rm = mat("Roof" + roof_col, color=roof_col, rough=0.6)
    win = mat("Window", color="#9cc3e0", rough=0.1)
    box("House", (w, d, h), (x, y, h / 2), wm)
    bm = bmesh.new()
    v = [bm.verts.new(c) for c in ((-w / 2 - 0.6, -d / 2 - 0.6, h), (w / 2 + 0.6, -d / 2 - 0.6, h), (w / 2 + 0.6, d / 2 + 0.6, h),
                                   (-w / 2 - 0.6, d / 2 + 0.6, h), (-w / 2 - 0.6, 0, h + d * 0.45), (w / 2 + 0.6, 0, h + d * 0.45))]
    for f in ((0, 1, 5, 4), (2, 3, 4, 5), (0, 4, 3), (1, 2, 5), (3, 2, 1, 0)):
        bm.faces.new([v[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(x, y, 0))
    obj_from_bm("HouseRoof", bm, rm)
    for i in range(int(w // 4)):
        wx = x - w / 2 + 2 + i * 4
        box("Window", (2, 0.1, 2.2), (wx, y - d / 2 - 0.05, h * 0.6), win)


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ground()
    # main tower behind-left of the character, second tower behind-right
    tower(-6.0, 13.0, 4.5, 6.0, "#e2502c", "#2c6fd1", "#2f9e4c", "#2f9e4c", open_sides=("front", "right"))
    stairs(-6.0, 10.0, 4.5, 3.0, "#2c6fd1", "#2f9e4c")
    tower(9.0, 17.0, 3.0, 5.0, "#e2502c", "#2c6fd1", "#2f9e4c", "#2c6fd1", open_sides=("left", "front"))
    tube_slide([(-3.2, 13.0, 5.6), (0.5, 13.4, 5.0), (3.6, 11.6, 3.9), (4.6, 8.6, 2.6), (3.2, 6.2, 1.5), (0.6, 5.6, 1.05)], 1.05, "#f4c21a")
    box("SlideExit", (2.4, 2.2, 0.25), (-0.2, 5.6, 0.55), mat("Slide"), bevel=0.05)
    for x, y, s in ((-22, 30, 1.2), (-12, 34, 1.0), (2, 38, 1.3), (16, 33, 1.1), (25, 26, 1.0), (-28, 18, 1.1), (30, 12, 1.2),
                    (-30, 2, 1.0), (14, 44, 1.4), (-6, 46, 1.2)):
        tree(x, y, s)
    bench(13, 4, math.radians(-20))
    bench(-15, 5, math.radians(25))
    lamp(-11, 1.5)
    lamp(12, 9)
    house(-30, 58, 16, 10, 9, "#e8dcc6", "#7b3b2a")
    house(-6, 64, 14, 10, 8, "#d4e2ea", "#3e4b5e")
    house(20, 60, 18, 12, 10, "#f0e6d0", "#8a4b33")

    out = os.path.join(ROOT, "web", "src", "scenes", "playground.glb")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_image_format="AUTO")
    os.makedirs(os.path.join(HERE, "out"), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(relative_remap=True, filepath=os.path.join(HERE, "out", "playground.blend"))
    print("Exported", out)


if __name__ == "__main__":
    build()
