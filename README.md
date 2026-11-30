# BiyaheTa-Bai: blocky character animations

A pipeline for blocky, Roblox-style 3D characters:

1. **Blender** builds and rigs the character, then exports a `.glb`.
2. **Three.js** loads the `.glb` and plays animations written in plain JavaScript.
3. The player builds into **one self-contained HTML file**, and a recorder turns each animation into an **MP4 and GIF** for sharing.

```
blender/build_character.py   model + rig, exports web/src/models/<name>.glb and blender/out/<name>.blend
web/src/animations/*.js      one file per animation (idle, walk, run, jump, wave, dance)
web/src/clip.js              turns an animation file into a THREE.AnimationClip
web/src/main.js              the player (scene, lights, baseplate, UI)
scripts/record.mjs           renders animations to renders/<name>.mp4 and .gif
```

## Setup

```bash
./setup.sh        # Blender 5.3 as a Python module (bpy) + three.js/vite
```

To edit models by hand, install the Blender desktop app from blender.org and open `blender/out/*.blend`.

## Everyday commands

```bash
# 1. Model: build or restyle a character
.venv/bin/python blender/build_character.py
.venv/bin/python blender/build_character.py --name red --shirt "#e04848" --pants "#2f3b59" --skin "#f2c79b"

# 2. Animate: live preview with hot reload at http://localhost:5173
cd web && npm run dev

# 3. Share
cd web && npm run build                     # -> web/dist/index.html (one file, works offline)
npm run record                              # -> renders/*.mp4 + *.gif (720x720, 2 loops)
npm run record -- --size 1080x1920 dance    # vertical video of one animation
```

Every `.glb` in `web/src/models/` shows up in the player's character picker.

## Writing an animation

Each bone is either a function of time `t` that returns rotation in degrees, or a list of `[time, x, y, z]` keyframes:

```js
export default {
  name: 'wave', duration: 2.4, loop: true,
  bones: {
    RightArm: { rot: t => [0, 0, -165 + 15 * Math.sin(2 * Math.PI * 2.5 * t)] },
    Hips:     { pos: [[0, 0, 0, 0], [1.2, 0, 0.3, 0], [2.4, 0, 0, 0]] },  // offset in studs
  },
};
```

Then add it to `web/src/animations/index.js`.

**Bones:** `Root`, `Hips`, `Torso`, `Head`, `LeftArm`, `RightArm`, `LeftLeg`, `RightLeg`.
Every bone's rest rotation is identity and the character faces +Z, so the axes are:

| axis | arms / legs | head / torso |
|---|---|---|
| x | negative swings forward, positive swings back | positive nods down |
| y | twist | positive turns to the character's left |
| z | LeftArm positive and RightArm negative raise out to the side | tilt |
