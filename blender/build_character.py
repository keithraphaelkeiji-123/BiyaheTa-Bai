"""
Build a blocky, Roblox-style character in Blender and export it as a rigged GLB.

Run (headless, no Blender GUI needed):
    .venv/bin/python blender/build_character.py
    .venv/bin/python blender/build_character.py --name hero --skin "#f2c79b" --shirt "#e04848" --pants "#2f3b59"

Or inside the Blender app: open the Scripting tab, load this file, press Run.

Output:
    web/src/models/<name>.glb      (loaded by the Three.js player)
    blender/out/<name>.blend       (editable source file to open in Blender)

Rig notes (important for animating in Three.js):
    Every bone points straight up with roll 0, so in Three.js each bone's rest
    rotation is identity and its axes line up with the world:
        rotation.x  -> swing forward/back   (arms, legs, head nod)
        rotation.y  -> twist left/right     (head turn, torso twist)
        rotation.z  -> raise sideways       (arm out to the side)
    Bone names: Root, Hips, Torso, Head, LeftArm, RightArm, LeftLeg, RightLeg
    Units: 1 Blender unit = 1 "stud". Character is ~5.3 units tall, faces +Z in Three.js.
"""

import argparse
import os
import sys

import bpy
import bmesh
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def parse_args():
    argv = sys.argv
    if "--" in argv:  # when run as: blender -b -P script.py -- --name x
        argv = argv[argv.index("--") + 1:]
    else:
        argv = argv[1:]
    p = argparse.ArgumentParser()
    p.add_argument("--name", default="blocky")
    p.add_argument("--skin", default="#f5c542")
    p.add_argument("--shirt", default="#2f80ed")
    p.add_argument("--pants", default="#3a9d5d")
    p.add_argument("--face", default="#1b1b1b")
    p.add_argument("--bevel", type=float, default=0.08, help="edge rounding of the body parts")
    return p.parse_args(argv)


def hex_to_rgba(h):
    h = h.lstrip("#")
    srgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    # Blender base colors are linear
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb]
    return (*lin, 1.0)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_material(name, hex_color, roughness=0.55):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_to_rgba(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    return mat


def box(name, size, center, mat, bone, bevel):
    """Create a beveled box, assign material + a single vertex group (rigid skinning)."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2])) + Vector(center)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=3, affect="EDGES", profile=0.5)
    bm.to_mesh(mesh)
    bm.free()
    for poly in mesh.polygons:
        poly.use_smooth = True
    obj.data.materials.append(mat)
    vg = obj.vertex_groups.new(name=bone)
    vg.add(list(range(len(mesh.vertices))), 1.0, "REPLACE")
    return obj


def build(args):
    reset_scene()
    skin = make_material("Skin", args.skin)
    shirt = make_material("Shirt", args.shirt)
    pants = make_material("Pants", args.pants)
    face = make_material("Face", args.face, roughness=0.3)

    # Blender is Z-up, character faces -Y (becomes +Z / toward camera in Three.js).
    b = args.bevel
    parts = [
        box("LeftLeg",  (0.98, 1.0, 2.0), ( 0.5, 0, 1.0), pants, "LeftLeg", b),
        box("RightLeg", (0.98, 1.0, 2.0), (-0.5, 0, 1.0), pants, "RightLeg", b),
        box("Torso",    (2.0, 1.0, 2.0),  ( 0.0, 0, 3.0), shirt, "Torso", b),
        box("LeftArm",  (1.0, 1.0, 2.0),  ( 1.5, 0, 3.0), skin,  "LeftArm", b),
        box("RightArm", (1.0, 1.0, 2.0),  (-1.5, 0, 3.0), skin,  "RightArm", b),
        box("Head",     (1.25, 1.2, 1.2), ( 0.0, 0, 4.62), skin, "Head", 0.22),
        # face: eyes + smile, slightly in front of the head
        box("EyeL",  (0.16, 0.04, 0.26), ( 0.25, -0.61, 4.75), face, "Head", 0.03),
        box("EyeR",  (0.16, 0.04, 0.26), (-0.25, -0.61, 4.75), face, "Head", 0.03),
        box("Mouth", (0.46, 0.04, 0.08), ( 0.0, -0.61, 4.42), face, "Head", 0.03),
        box("MouthL", (0.08, 0.04, 0.12), ( 0.25, -0.61, 4.48), face, "Head", 0.02),
        box("MouthR", (0.08, 0.04, 0.12), (-0.25, -0.61, 4.48), face, "Head", 0.02),
    ]

    # Join into one mesh (one SkinnedMesh in Three.js, multiple materials).
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[2]
    bpy.ops.object.join()
    body = bpy.context.active_object
    body.name = "Body"

    # Armature: every bone points +Z with roll 0 -> identity rest rotation in glTF.
    arm_data = bpy.data.armatures.new("Rig")
    rig = bpy.data.objects.new("Rig", arm_data)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    bones = {}

    def bone(name, head, parent=None, length=0.5):
        eb = arm_data.edit_bones.new(name)
        eb.head = head
        eb.tail = (head[0], head[1], head[2] + length)
        eb.roll = 0.0
        if parent:
            eb.parent = bones[parent]
        bones[name] = eb

    bone("Root", (0, 0, 0))
    bone("Hips", (0, 0, 2.0), "Root")
    bone("Torso", (0, 0, 2.0), "Hips", length=2.0)   # pivot at waist
    bone("Head", (0, 0, 4.0), "Torso")               # pivot at neck
    bone("LeftArm", (1.5, 0, 3.5), "Torso")          # pivot at shoulder
    bone("RightArm", (-1.5, 0, 3.5), "Torso")
    bone("LeftLeg", (0.5, 0, 2.0), "Hips")           # pivot at hip
    bone("RightLeg", (-0.5, 0, 2.0), "Hips")
    bpy.ops.object.mode_set(mode="OBJECT")

    body.parent = rig
    mod = body.modifiers.new("Armature", "ARMATURE")
    mod.object = rig
    return rig, body


def export(name):
    models_dir = os.path.join(ROOT, "web", "src", "models")
    blend_dir = os.path.join(ROOT, "blender", "out")
    os.makedirs(models_dir, exist_ok=True)
    os.makedirs(blend_dir, exist_ok=True)
    glb = os.path.join(models_dir, f"{name}.glb")
    bpy.ops.export_scene.gltf(
        filepath=glb,
        export_format="GLB",
        export_yup=True,
        export_skins=True,
        export_animations=False,  # animations are authored in Three.js
        export_apply=False,
    )
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(blend_dir, f"{name}.blend"))
    print(f"Exported {glb}")


if __name__ == "__main__":
    a = parse_args()
    build(a)
    export(a.name)
