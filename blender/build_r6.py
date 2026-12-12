"""
Build a textured, rigged R6 character for the shorts pipeline.

    .venv/bin/python blender/textures.py            # once, makes the textures
    .venv/bin/python blender/build_r6.py kai        # -> web/src/models/kai.glb + blender/out/kai.blend

Body parts are UV-mapped into the clothing atlas (lib/layout.py), so outfits are
just textures. The face is a decal on the rounded head (material "Face"), swapped
in Three.js for expressions. Rig: same bones as the starter character, all with
identity rest rotation (see blender/build_character.py).
"""
import math
import os
import shutil
import sys

import bpy  # noqa: I001  (bpy must be imported before bmesh)
import bmesh
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(HERE, "lib"))
from layout import PARTS, atlas_uv, face_ab, face_from_normal  # noqa: E402

TEX = os.path.join(HERE, "textures")

CHARACTERS = {
    "kai": dict(clothing="kai_clothing.jpg", face="face_worried.jpg", hair="#16171d", hair_style="kai",
                cap="kai_cap.jpg", cap_brim="#c81f2e", hoodie=True, lining="#ecebe6", jacket="#1d2a52"),
    "leo": dict(clothing="leo_clothing.jpg", face="face_grin_tan.jpg", hair="#2b1a12", hair_style="spiky"),
    "mia": dict(clothing="mia_clothing.jpg", face="face_smile_tan.jpg", hair="#3a2418", hair_style="pigtails"),
    "kid1": dict(clothing="kid1_clothing.jpg", face="face_smile_brown.jpg", hair="#121212", hair_style="buzz"),
    "kid2": dict(clothing="kid2_clothing.jpg", face="face_smile.jpg", hair="#e0b864", hair_style="messy",
                 hoodie=True, lining="#fff1e0", jacket="#ff8a3d"),
    "teacher": dict(clothing="teacher_clothing.jpg", face="face_serious_brown.jpg", hair="#9a9a9e", hair_style="buzz"),
    "kid3": dict(clothing="kid3_clothing.jpg", face="face_smile_tan.jpg", hair="#4a2f1f", hair_style="messy"),
}

POS = {  # part centres (Blender: X left, -Y front, Z up)
    "LeftLeg": (0.5, 0, 1.0), "RightLeg": (-0.5, 0, 1.0),
    "Torso": (0, 0, 3.0),
    "LeftArm": (1.5, 0, 3.0), "RightArm": (-1.5, 0, 3.0),
}
HEAD_C = Vector((0, 0, 4.6))
HEAD_S = (1.25, 1.2, 1.2)


def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c] + [1.0]


def material(name, color=None, image=None, rough=0.6, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if image:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(os.path.join(TEX, image), check_existing=True)
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    elif color:
        bsdf.inputs["Base Color"].default_value = srgb(color)
    return m


def new_obj(name, bm):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    return ob


def finish(ob, mat, bone, smooth=True):
    ob.data.materials.append(mat)
    for p in ob.data.polygons:
        p.use_smooth = smooth
    vg = ob.vertex_groups.new(name=bone)
    vg.add(list(range(len(ob.data.vertices))), 1.0, "REPLACE")
    return ob


# ------------------------------------------------------------------ body parts
def body_part(part, mat):
    sx, sy, sz = PARTS[part]
    half = (sx / 2, sy / 2, sz / 2)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz))
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.035, segments=2, affect="EDGES", profile=0.5)
    uv = bm.loops.layers.uv.new("UVMap")
    bm.normal_update()
    for f in bm.faces:
        face = face_from_normal(f.normal)
        for loop in f.loops:
            a, b = face_ab(face, loop.vert.co, half)
            loop[uv].uv = atlas_uv(part, face, a, b)
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(POS[part]))
    return finish(new_obj(part, bm), mat, part, smooth=False)


def head(mat):
    w, d, h = HEAD_S
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * w, v.co.y * d, v.co.z * h))
    vert_edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > 0.5]
    bmesh.ops.bevel(bm, geom=vert_edges, offset=0.36, segments=8, affect="EDGES", profile=0.5)
    zt, zb = h / 2, -h / 2
    ring = [e for e in bm.edges if all(abs(v.co.z - zt) < 1e-4 for v in e.verts) or all(abs(v.co.z - zb) < 1e-4 for v in e.verts)]
    ring = [e for e in ring if len(e.link_faces) == 2 and any(abs(f.normal.z) < 0.9 for f in e.link_faces)]
    bmesh.ops.bevel(bm, geom=ring, offset=0.16, segments=5, affect="EDGES", profile=0.5)
    bm.normal_update()
    uv = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        front = f.normal.y < 0.05
        for loop in f.loops:
            co = loop.vert.co
            loop[uv].uv = ((co.x + w / 2) / w, (co.z + h / 2) / h) if front else (0.02, 0.02)
    bmesh.ops.translate(bm, verts=bm.verts, vec=HEAD_C)
    return finish(new_obj("Head", bm), mat, "Head")


# ------------------------------------------------------------------ accessories
def ellipsoid(name, center, scale, mat, bone, keep=None, segs=32, rings=16):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
    if keep:
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep(v.co)], context="VERTS")
    for v in bm.verts:
        v.co = Vector((v.co.x * scale[0], v.co.y * scale[1], v.co.z * scale[2])) + Vector(center)
    return bm


def spike(bm_target, base, direction, radius, length, flat=0.5, segs=7):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=radius, radius2=0.0, depth=length)
    d = Vector(direction).normalized()
    rot = Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4()
    m = Matrix.Translation(Vector(base)) @ rot @ Matrix.Translation((0, 0, length / 2)) @ Matrix.Diagonal((1, flat, 1, 1))
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    me = bpy.data.meshes.new("tmp")
    bm.to_mesh(me)
    bm.free()
    bm_target.from_mesh(me)
    bpy.data.meshes.remove(me)


def hair(mat, style="kai"):
    hc = HEAD_C
    if style == "kai":
        bm = ellipsoid("Hair", (0, 0.07, hc.z + 0.16), (0.7, 0.67, 0.52), mat, "Head", keep=lambda co: co.y > -0.35)
        # fringe sweeps over the character's right eye (viewer's left) and leaves the other eye clear
        spikes = [
            ((0.4, -0.6, 4.82), (-0.88, -0.1, -0.4), 0.14, 0.3),
            ((0.2, -0.62, 4.83), (-0.9, -0.1, -0.35), 0.15, 0.3),
            ((0.0, -0.62, 4.8), (-0.6, -0.1, -0.8), 0.17, 0.55),
            ((-0.16, -0.63, 4.8), (-0.45, -0.1, -0.9), 0.17, 0.6),
            ((-0.32, -0.62, 4.8), (-0.2, -0.08, -0.98), 0.16, 0.55),
            ((-0.48, -0.52, 4.8), (-0.1, -0.04, -1), 0.15, 0.6),
            ((0.5, -0.5, 4.8), (0.15, -0.04, -1), 0.13, 0.36),
            ((0.66, -0.1, 4.78), (0.2, 0.1, -1), 0.16, 0.5),
            ((-0.66, -0.1, 4.78), (-0.2, 0.1, -1), 0.16, 0.55),
            ((0.4, 0.52, 4.78), (0.2, 0.5, -1), 0.18, 0.5),
            ((-0.4, 0.52, 4.78), (-0.2, 0.5, -1), 0.18, 0.5),
            ((0.0, 0.62, 4.78), (0, 0.45, -1), 0.2, 0.55),
        ]
        flat = 0.55
    else:
        # a hair "helmet" over the top and back of the head, clear of the face
        tight = style == "buzz"
        bm = ellipsoid("Hair", (0, 0.05, 4.8), (0.68 if tight else 0.71, 0.66 if tight else 0.69, 0.5 if tight else 0.56),
                       mat, "Head", keep=lambda co: co.z > 0.38 or co.y > 0.12)
        flat = 0.8
        spikes = []
        if style == "spiky":  # big anime spikes swept up and back
            spikes = [
                ((0, 0, 5.2), (0, 0.35, 1), 0.32, 0.85), ((0.36, 0.1, 5.15), (0.55, 0.3, 0.8), 0.27, 0.75),
                ((-0.36, 0.1, 5.15), (-0.55, 0.3, 0.8), 0.27, 0.75), ((0.22, 0.45, 5.05), (0.25, 1, 0.45), 0.27, 0.75),
                ((-0.22, 0.45, 5.05), (-0.25, 1, 0.45), 0.27, 0.75), ((0, -0.32, 5.18), (0, -0.55, 0.85), 0.25, 0.62),
                ((0.58, -0.1, 4.98), (1, 0.1, 0.35), 0.2, 0.48), ((-0.58, -0.1, 4.98), (-1, 0.1, 0.35), 0.2, 0.48),
                ((0.26, -0.6, 5.0), (0.15, -0.35, -1), 0.13, 0.3), ((-0.2, -0.6, 5.0), (-0.1, -0.35, -1), 0.13, 0.34),
            ]
        elif style == "messy":
            spikes = [((x, -0.6, 5.0), (x * 0.4, -0.4, -1), 0.14, 0.3) for x in (-0.36, -0.12, 0.13, 0.37)]
            spikes += [((0.3, 0.2, 5.25), (0.6, 0.2, 0.7), 0.2, 0.35), ((-0.3, 0.25, 5.25), (-0.5, 0.4, 0.7), 0.2, 0.35),
                       ((0, 0.45, 5.15), (0, 1, 0.4), 0.22, 0.4), ((0.1, -0.2, 5.3), (0.2, -0.3, 1), 0.2, 0.3)]
        elif style == "pigtails":
            bangs = ellipsoid("Bangs", (0, -0.56, 5.0), (0.64, 0.15, 0.22), mat, "Head", keep=lambda co: co.z > -0.6)
            for sx in (-1, 1):
                bun = ellipsoid("Bun", (sx * 0.74, 0.12, 5.08), (0.3, 0.3, 0.3), mat, "Head", segs=20, rings=10)
                me = bpy.data.meshes.new("tmp"); bun.to_mesh(me); bun.free(); bm.from_mesh(me); bpy.data.meshes.remove(me)
            me = bpy.data.meshes.new("tmp"); bangs.to_mesh(me); bangs.free(); bm.from_mesh(me); bpy.data.meshes.remove(me)
    for base, d, r, L in spikes:
        spike(bm, base, d, r, L, flat=flat)
    return finish(new_obj("Hair", bm), mat, "Head")


def cap(mat_white, mat_red):
    base_z = 4.86
    crown = ellipsoid("Cap", (0, 0.03, base_z), (0.84, 0.82, 0.6), mat_white, "Head", keep=lambda co: co.z > -0.02, segs=40, rings=20)
    uv = crown.loops.layers.uv.new("UVMap")
    for f in crown.faces:
        for loop in f.loops:
            co = loop.vert.co
            loop[uv].uv = ((co.x + 0.84) / 1.68, (co.z - base_z) / 0.6) if co.y < 0.1 else (0.02, 0.98)
    ob_c = finish(new_obj("CapCrown", crown), mat_white, "Head")
    # brim: a curved slab in front of the crown
    bm = bmesh.new()
    n = 18
    inner, outer = [], []
    for i in range(n + 1):
        t = math.pi + 0.25 + (math.pi - 0.5) * i / n
        c, s = math.cos(t), math.sin(t)
        ext = 0.6 * (max(0.0, -s)) ** 1.3
        inner.append((0.83 * c, 0.81 * s + 0.03))
        outer.append((0.83 * c + c * ext * 0.3, 0.81 * s + 0.03 + s * ext))
    def z_of(x, y):
        return base_z + 0.03 - 0.12 * (x / 0.85) ** 2 + 0.08 * (y + 0.8)  # sides curve down, front dips
    top = [bm.verts.new((x, y, z_of(x, y))) for x, y in inner + outer[::-1]]
    bot = [bm.verts.new((x, y, z_of(x, y) - 0.045)) for x, y in inner + outer[::-1]]
    m = len(inner)
    for i in range(m - 1):
        a, b = i, i + 1
        oa, ob = 2 * m - 1 - i, 2 * m - 2 - i
        bm.faces.new([top[a], top[b], top[ob], top[oa]])
        bm.faces.new([bot[oa], bot[ob], bot[b], bot[a]])
    ring = list(range(2 * m))
    for i in ring:
        j = (i + 1) % (2 * m)
        bm.faces.new([top[j], top[i], bot[i], bot[j]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob_b = finish(new_obj("CapBrim", bm), mat_red, "Head", smooth=True)
    btn = ellipsoid("CapButton", (0, 0.03, base_z + 0.595), (0.08, 0.08, 0.04), mat_red, "Head", segs=12, rings=6)
    ob_btn = finish(new_obj("CapButton", btn), mat_red, "Head")
    return [ob_c, ob_b, ob_btn]


def hoodie_extras(mat_lining, mat_jacket, mat_string):
    obs = []
    bpy.ops.mesh.primitive_torus_add(major_radius=0.55, minor_radius=0.15, major_segments=40, minor_segments=12,
                                     location=(0, 0.03, 4.0))
    ring = bpy.context.active_object
    ring.name = "HoodTrim"
    ring.scale = (1.0, 0.82, 0.95)
    bpy.ops.object.transform_apply(scale=True)
    obs.append(finish(ring, mat_lining, "Torso"))
    hood = ellipsoid("Hood", (0, 0.5, 3.86), (0.78, 0.26, 0.42), mat_jacket, "Torso", keep=lambda co: co.y > -0.2)
    obs.append(finish(new_obj("Hood", hood), mat_jacket, "Torso"))
    for sx in (-1, 1):
        bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.035, depth=0.56, location=(sx * 0.16, -0.535, 3.63))
        s = bpy.context.active_object
        s.rotation_euler = (math.radians(4), 0, 0)
        bpy.ops.object.transform_apply(rotation=True)
        obs.append(finish(s, mat_string, "Torso"))
        bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.045, depth=0.09, location=(sx * 0.16, -0.545, 3.33))
        obs.append(finish(bpy.context.active_object, mat_jacket, "Torso"))
    return obs


# ------------------------------------------------------------------ rig + export
def rig():
    arm = bpy.data.armatures.new("Rig")
    ob = bpy.data.objects.new("Rig", arm)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode="EDIT")
    eb = {}

    def bone(name, head, parent=None, length=0.5):
        b = arm.edit_bones.new(name)
        b.head = head
        b.tail = (head[0], head[1], head[2] + length)
        b.roll = 0
        if parent:
            b.parent = eb[parent]
        eb[name] = b

    bone("Root", (0, 0, 0))
    bone("Hips", (0, 0, 2.0), "Root")
    bone("Torso", (0, 0, 2.0), "Hips", 2.0)
    bone("Head", (0, 0, 4.0), "Torso")
    bone("LeftArm", (1.5, 0, 3.5), "Torso")
    bone("RightArm", (-1.5, 0, 3.5), "Torso")
    bone("LeftLeg", (0.5, 0, 2.0), "Hips")
    bone("RightLeg", (-0.5, 0, 2.0), "Hips")
    bpy.ops.object.mode_set(mode="OBJECT")
    return ob


def build(name):
    cfg = CHARACTERS[name]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_cloth = material("Clothing", image=cfg["clothing"], rough=0.78)
    m_face = material("Face", image=cfg["face"], rough=0.5)
    m_hair = material("Hair", color=cfg["hair"], rough=0.42)

    parts = [body_part(p, m_cloth) for p in PARTS]
    parts.append(head(m_face))
    parts.append(hair(m_hair, cfg.get("hair_style", "kai")))
    if cfg.get("cap"):
        parts += cap(material("CapWhite", image=cfg["cap"], rough=0.7), material("CapRed", color=cfg["cap_brim"], rough=0.55))
    if cfg.get("hoodie"):
        parts += hoodie_extras(material("Lining", color=cfg["lining"], rough=0.95),
                               material("Jacket", color=cfg["jacket"], rough=0.8), material("String", color="#f4f4f2", rough=0.7))

    bpy.ops.object.select_all(action="DESELECT")
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    body = bpy.context.active_object
    body.name = "Body"

    r = rig()
    body.parent = r
    mod = body.modifiers.new("Armature", "ARMATURE")
    mod.object = r

    out = os.path.join(ROOT, "web", "src", "models", f"{name}.glb")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_skins=True,
                              export_animations=False, export_image_format="AUTO")
    os.makedirs(os.path.join(HERE, "out"), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(relative_remap=True, filepath=os.path.join(HERE, "out", f"{name}.blend"))
    # expression decals, swapped at runtime by the shorts renderer
    faces = os.path.join(ROOT, "web", "src", "models", "faces")
    os.makedirs(faces, exist_ok=True)
    for f in os.listdir(TEX):
        if f.startswith("face_"):
            shutil.copy(os.path.join(TEX, f), faces)
    print("Exported", out)


if __name__ == "__main__":
    names = sys.argv[1:] or ["kai"]
    for n in (CHARACTERS if names == ["all"] else names):
        build(n)
