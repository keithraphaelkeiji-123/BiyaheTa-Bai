# BiyaheTa-Bai: Roblox-style 3D animations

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

## Story shorts (vertical 1080×1920 videos)

The look is defined in [docs/style-guide.md](docs/style-guide.md), written from the reference shorts.

```
blender/textures.py          procedural textures: clothing atlas, face decals, cap logo, flagstone, grass
blender/lib/layout.py        R6 body sizes + clothing-atlas layout (like a Roblox shirt/pants template)
blender/build_r6.py          textured, rigged R6 character (kai): hoodie, cap, hair, face decal
blender/build_playground.py  playground set: flagstone plaza, play tower, tube slide, trees, houses
web/shorts/src/engine.js     renderer: sky + clouds, image lighting, sun shadows, depth of field, bloom, grade
web/shorts/src/aura*.js      power aura: fire outline on the silhouette, flame accents, embers, shockwave
web/shorts/src/shots/*.js    one file per short: character keyframes, camera, effects and caption timing
scripts/render-short.mjs     frame-exact export of the 3D plate (no text) to renders/plates/<name>.mp4
remotion/src/captions/*.json caption word timings per short (Remotion Caption[] format)
remotion/src/Captions.tsx    captions: TikTok-style pages (@remotion/captions), spring pop-in, outlined Montserrat
remotion/render.mjs          composites captions over the plate -> renders/shorts/<name>.mp4
```

```bash
.venv/bin/python blender/textures.py          # after changing an outfit or face
.venv/bin/python blender/build_r6.py kai       # character  -> web/src/models/kai.glb
.venv/bin/python blender/build_playground.py   # set        -> web/src/scenes/playground.glb

cd web
npm run shorts                                 # live 3D preview at http://localhost:5174 (?t=2.1 freezes a frame)
npm run shorts:build && npm run shorts:render  # 3D plate -> renders/plates/power.mp4
npm run shorts:render -- --frames 0,60 --stills   # quick PNG checks

cd ../remotion
npm run studio                                 # Remotion Studio: preview and tweak captions over the plate
npm run render                                 # final video -> renders/shorts/power.mp4
```

Captions live in `remotion/src/captions/<short>.json`: one entry per word with `startMs`/`endMs`
(leading space before every word but the first, as Remotion's caption tools expect). Words that fall
within 3 seconds of each other share a page; set `"pageBreakAfter": true` on a word to force a new page.
Remotion is free for individuals and small teams; larger companies need a Remotion company license.

A new outfit is a new entry in `KAI`-style colors in `textures.py` plus a `CHARACTERS` entry in `build_r6.py`.
A new short is a new file in `web/shorts/src/shots/` registered in `web/shorts/src/main.js`.
Faces available: `worried`, `grin`, `cry` (swap them by time in the shot file).

## Voiced stories

A story lives in `stories/<id>/`: `script.json` holds the lines (what is said, and the caption text with
CAPS emphasis and `|` page breaks), the voice settings and the sound-effect cues (each pinned to a word).

```bash
.venv/bin/python scripts/make-voice.py one-rule      # voice + sfx -> remotion/public/audio/one-rule/, stories/one-rule/timing.json
cd web && npm run shorts:build && npm run shorts:render -- --short one-rule   # 3D plate, beats timed from timing.json
cd ../remotion && npm run render -- one-rule         # voice + sfx + captions -> renders/shorts/one-rule.mp4
```

- `voice.engine`: `"elevenlabs"` (exact word timestamps; needs a working ElevenLabs key) or `"kokoro"`
  (local model in `.models/`, downloaded from the kokoro-onnx GitHub release; word times are estimated).
- `voice.pitch` raises the pitch without changing timing (1.7 gives the high story-narrator voice),
  `voice.tempo` speeds it up slightly. Regenerating the voice re-times captions, cuts and effects.
- Sound effects come from ElevenLabs; without a working key, simple synthesized versions are used
  (the crowd cheer has no fallback and is skipped).
