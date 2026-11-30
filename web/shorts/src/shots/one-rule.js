// "One Rule": the full short. Script: stories/one-rule/README.md.
// Every beat is timed from the voiceover's word timings (stories/one-rule/timing.json),
// so regenerating the voice re-times the cuts, poses, faces and effects automatically.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildClip } from '../../../src/clip.js';
import { createAura, PALETTES } from '../aura.js';
import { AURA_LAYER } from '../auraOutline.js';
import { key, spline, wobble, range, easeOut, smooth } from '../timeline.js';
import timing from '../../../../stories/one-rule/timing.json';
import kaiUrl from '../../../src/models/kai.glb?url';
import playgroundUrl from '../../../src/scenes/playground.glb?url';
import faceSmile from '../../../src/models/faces/face_smile.jpg?url';
import faceSerious from '../../../src/models/faces/face_serious.jpg?url';
import faceWorried from '../../../src/models/faces/face_worried.jpg?url';
import faceGrin from '../../../src/models/faces/face_grin.jpg?url';
import faceCry from '../../../src/models/faces/face_cry.jpg?url';

// ---------------------------------------------------------------- timing from the voiceover
const sec = ms => ms / 1000;
const line = b => ({ s: sec(timing.beats[b].startMs), e: sec(timing.beats[b].endMs) });
const word = (b, w) => sec(timing.beats[b].words[w]);
const T = Object.fromEntries(['hook', 'rule', 'once', 'warn', 'today', 'cheer', 'until', 'twist'].map(b => [b, line(b)]));
const DURATION = sec(timing.durationMs);
const CUT = 0.1;                                   // cut just before each line starts
const cut = b => (b === 'hook' ? 0 : T[b].s - CUT);
const IGN = word('today', 'mine');                 // aura ignites on "MINE"
const FOREVER = word('warn', 'forever');           // face breaks on "FOREVER"
const REMEMBER = word('until', 'remembered');
const GLITCH = word('twist', 'second');            // starts glitching on "SECOND"
const VANISH = T.twist.e + 0.3;                    // gone

// ---------------------------------------------------------------- poses (degrees, bone axes; see web/src/clip.js)
const POSES = {
  rest:    { RightArm: [4, 0, -5], LeftArm: [4, 0, 5], Head: [0, 0, 0], Torso: [0, 0, 0], LeftLeg: [0, 0, 1], RightLeg: [0, 0, -1] },
  present: { RightArm: [-28, 0, -38], LeftArm: [-28, 0, 38], Head: [-5, 0, 0], Torso: [-3, 0, 0] },
  oneUp:   { RightArm: [-172, 0, -6], LeftArm: [6, 0, 7], Head: [-8, -8, 0], Torso: [-4, -6, 0] },
  inspect: { RightArm: [-76, 0, 13], LeftArm: [4, 0, 5], Head: [19, -15, 0], Torso: [3, -5, 0] },
  warn:    { RightArm: [8, 0, -8], LeftArm: [8, 0, 8], Head: [5, 0, 0], Torso: [4, 0, 0] },
  brace:   { RightArm: [12, 0, -21], LeftArm: [12, 0, 21], Head: [-2, 0, 0], Torso: [11, 0, 0] },
  flare:   { RightArm: [-14, 0, -42], LeftArm: [-14, 0, 42], Head: [-13, 0, 0], Torso: [-7, 0, 0], LeftLeg: [9, 0, 6], RightLeg: [-7, 0, -6] },
  cheer:   { RightArm: [-165, 0, -18], LeftArm: [-14, 0, 42], Head: [-15, 8, 0], Torso: [-6, 4, 0], LeftLeg: [10, 0, 6], RightLeg: [-6, 0, -6] },
  droop:   { RightArm: [6, 0, -24], LeftArm: [6, 0, 24], Head: [3, 0, 0], Torso: [6, 0, 0], LeftLeg: [4, 0, 4], RightLeg: [2, 0, -4] },
  twist:   { RightArm: [10, 0, -16], LeftArm: [10, 0, 16], Head: [4, 0, 3], Torso: [3, 0, 0], LeftLeg: [3, 0, 3], RightLeg: [1, 0, -3] },
};
const POSE_TIMELINE = [
  [0, 'rest'], [T.hook.s + 0.3, 'rest'], [T.hook.s + 0.7, 'present', easeOut], [cut('rule'), 'present'],
  [cut('rule') + 0.001, 'rest'], [cut('rule') + 0.2, 'oneUp', easeOut], [cut('once'), 'oneUp'],
  [cut('once') + 0.001, 'inspect'], [cut('warn'), 'inspect'],
  [cut('warn') + 0.001, 'warn'], [cut('today'), 'warn'],
  [cut('today') + 0.001, 'rest'], [T.today.s + 0.35, 'brace'], [IGN, 'brace'], [IGN + 0.16, 'flare', easeOut],
  [cut('cheer'), 'flare'], [cut('cheer') + 0.25, 'cheer', easeOut], [cut('until'), 'cheer'],
  [cut('until') + 0.001, 'cheer'], [REMEMBER + 0.15, 'droop'], [cut('twist'), 'droop'],
  [cut('twist') + 0.001, 'twist'], [DURATION, 'twist'],
];
const FACES = [[0, 'smile'], [cut('rule'), 'serious'], [cut('once'), 'worried'], [FOREVER, 'cry'],
  [cut('today'), 'serious'], [IGN - 0.03, 'grin'], [REMEMBER + 0.1, 'worried'], [cut('twist'), 'cry']];

// ---------------------------------------------------------------- cameras (one per line; hard cuts between)
const SHOTS = [
  { at: cut('hook'), pos: [[2.6, 2.6, 13.5], [1.5, 2.7, 11.4]], tgt: [[0, 2.9, 0], [0, 3.0, 0]], fov: 52 },
  { at: cut('rule'), pos: [[-2.4, 2.1, 8.6], [-2.0, 2.2, 7.7]], tgt: [[0, 4.3, 0], [0, 4.4, 0]], fov: 50 },
  { at: cut('once'), pos: [[3.4, 3.7, 7.4], [2.9, 3.7, 6.5]], tgt: [[-0.7, 3.75, 0.6], [-0.7, 3.85, 0.6]], fov: 46 },
  { at: cut('warn'), pos: [[0.5, 4.45, 5.0], [0.3, 4.5, 4.0]], tgt: [[0, 4.55, 0], [0, 4.58, 0]], fov: 42, mood: 'dark' },
  { at: cut('today'), pos: [[1.2, 2.4, 10.4], [0.6, 2.5, 9.2]], tgt: [[0, 3.0, 0], [0, 3.3, 0]], fov: 50, punch: true },
  { at: cut('cheer'), path: [[3.6, 1.2, 8.2], [0.6, 0.9, 8.8], [-3.2, 1.3, 7.9]], tgt: [[0, 4.3, 0], [0, 4.4, 0]], fov: 48 },
  { at: cut('until'), pos: [[0.4, 5.15, 6.0], [0.25, 5.15, 4.6]], tgt: [[0, 5.4, 0], [0, 5.4, 0]], fov: 42 },
  { at: cut('twist'), pos: [[0.2, 3.6, 9.8], [0, 3.7, 9.0]], tgt: [[0, 4.0, 0], [0, 4.0, 0]], fov: 46 },
];
const shotAt = t => {
  let i = 0;
  while (i + 1 < SHOTS.length && t >= SHOTS[i + 1].at) i++;
  const end = i + 1 < SHOTS.length ? SHOTS[i + 1].at : DURATION;
  return { shot: SHOTS[i], u: (t - SHOTS[i].at) / (end - SHOTS[i].at) };
};

// ---------------------------------------------------------------- character motion
const jit = (t, s) => Math.sin(t * 61 + s) * 0.6 + Math.sin(t * 97 + s * 2.3) * 0.4;
const trem = t => (t > T.today.s + 0.3 && t < IGN ? range(t, T.today.s + 0.3, IGN) : 0);
const hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const glitchOn = t => t >= GLITCH && t < VANISH;
// character visibility while glitching out: more and more frames drop out
const visibleAt = t => {
  if (t >= VANISH) return false;
  if (!glitchOn(t)) return true;
  const k = range(t, GLITCH, VANISH);
  return hash(Math.floor(t * 30), 3) > 0.15 + 0.7 * k;
};
const floatY = t => {
  if (t < IGN) return 0;
  const up = 1.0 * easeOut((t - IGN) / 1.6);
  const sink = 0.25 * smooth(range(t, REMEMBER, cut('twist') + 0.6));
  return up - sink + 0.07 * Math.sin((t - IGN) * 4.2) * range(t, IGN + 0.3, IGN + 0.8);
};

function characterClip(model) {
  const bones = ['RightArm', 'LeftArm', 'Head', 'Torso', 'LeftLeg', 'RightLeg'];
  const keysFor = b => POSE_TIMELINE.map(([t, p, e]) => [t, POSES[p][b] ?? POSES.rest[b], e]);
  const layers = {
    Torso: t => [1.2 * Math.sin(t * 2.6), 0, trem(t) * 1.6 * jit(t, 1)],
    Head: t => [trem(t) * 2.5 * jit(t, 2), trem(t) * 2 * jit(t, 3) + (t > FOREVER - 0.5 && t < cut('today') ? 7 * Math.sin((t - FOREVER) * 16) * range(t, FOREVER - 0.5, FOREVER) : 0), 0],
    RightArm: t => [trem(t) * 5 * jit(t, 4) + (t > cut('cheer') + 0.25 && t < cut('until') ? 10 * Math.sin((t - cut('cheer')) * 12) : 0), 0, trem(t) * 3 * jit(t, 5)],
    LeftArm: t => [trem(t) * 5 * jit(t, 6), 0, trem(t) * 3 * jit(t, 7)],
  };
  const def = { name: 'one-rule', duration: DURATION, fps: 60, bones: {} };
  for (const b of bones) {
    const keys = keysFor(b);
    const layer = layers[b] ?? (() => [0, 0, 0]);
    def.bones[b] = { rot: t => key(t, keys).map((v, i) => v + layer(t)[i]) };
  }
  def.bones.Root = { pos: t => [glitchOn(t) ? (hash(Math.floor(t * 30), 7) - 0.5) * 0.5 : 0, floatY(t), 0] };
  return buildClip(def, model);
}

function loadTex(loader, url) {
  return new Promise(res => loader.load(url, tx => { tx.flipY = false; tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; res(tx); }));
}

export default {
  name: 'one-rule',
  duration: DURATION,
  fps: timing.fps,
  stage: { sunDir: new THREE.Vector3(0.62, 0.72, 0.5) },

  async setup(stage) {
    const { scene, camera } = stage;
    const gltf = new GLTFLoader();
    const [set, kai] = await Promise.all([gltf.loadAsync(playgroundUrl), gltf.loadAsync(kaiUrl)]);
    set.scene.traverse(o => {
      if (!o.isMesh) return;
      o.receiveShadow = true;
      o.castShadow = !/Plaza|Lawn/.test(o.name);
      for (const m of [o.material].flat()) {
        if (m.map) m.map.anisotropy = 8;
        if (m.name === 'Slide') m.side = THREE.DoubleSide;
      }
    });
    scene.add(set.scene);

    const character = kai.scene;
    let faceMat;
    character.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true;
      o.layers.enable(AURA_LAYER);
      for (const m of [o.material].flat()) {
        if (m.name === 'Face') faceMat = m;
        if (m.map) m.map.anisotropy = 8;
      }
    });
    scene.add(character);
    const tl = new THREE.TextureLoader();
    const faces = Object.fromEntries(await Promise.all(
      Object.entries({ smile: faceSmile, serious: faceSerious, worried: faceWorried, grin: faceGrin, cry: faceCry })
        .map(async ([k, u]) => [k, await loadTex(tl, u)])));

    const mixer = new THREE.AnimationMixer(character);
    const action = mixer.clipAction(characterClip(character));
    action.setLoop(THREE.LoopOnce);
    action.clampWhenFinished = true;
    action.play();

    const aura = createAura(character, { palette: PALETTES.fire, noise: stage.noise });
    scene.add(aura.group);
    stage.hideForDepth.push(...aura.depthHidden);
    stage.outline.setPalette(PALETTES.fire);

    const g = stage.grade.uniforms;
    const base = { sat: g.saturation.value, vig: g.vignette.value, warm: g.warm.value.clone() };
    const head = character.getObjectByName('Head');
    const headPos = new THREE.Vector3();

    return function update(t) {
      t = Math.min(t, DURATION - 1e-4);
      mixer.setTime(t);
      faceMat.map = faces[FACES.filter(([ft]) => ft <= t).pop()[1]];
      const visible = visibleAt(t);
      character.visible = visible;

      // camera for the current shot
      const { shot, u } = shotAt(t);
      const e = smooth(u) * 0.7 + u * 0.3;
      const pos = shot.path ? spline(u, shot.path.map((p, i) => [i / (shot.path.length - 1), p]))
        : new THREE.Vector3(...shot.pos[0]).lerp(new THREE.Vector3(...shot.pos[1]), e);
      const tgt = new THREE.Vector3(...shot.tgt[0]).lerp(new THREE.Vector3(...shot.tgt[1]), e);
      const shake = (t > IGN ? 0.17 * Math.exp(-(t - IGN) * 3.2) : 0) + trem(t) * 0.03
        + (glitchOn(t) ? 0.05 : 0) + (t > VANISH ? 0.12 * Math.exp(-(t - VANISH) * 5) : 0);
      const hand = 0.045;
      const off = new THREE.Vector3(wobble(t, 1, 9) * shake + wobble(t, 4, 0.5) * hand, wobble(t, 2, 9) * shake + wobble(t, 5, 0.45) * hand, 0);
      camera.position.copy(pos).add(off);
      camera.lookAt(tgt.add(off.multiplyScalar(0.6)));
      camera.fov = shot.punch ? key(t, [[0, shot.fov], [IGN, shot.fov], [IGN + 0.22, shot.fov - 6, easeOut]]) : shot.fov;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();

      // aura: pre-glow while bracing, burst on MINE, sputters on "remembered", dies as he vanishes
      let amount = 0;
      if (t >= T.today.s && t < IGN - 0.04) amount = 0.12 * trem(t);
      else if (t >= IGN - 0.04 && t < REMEMBER) amount = key(t, [[IGN - 0.04, 0.15], [IGN + 0.12, 1.15, easeOut], [IGN + 0.7, 0.85]]);
      else if (t >= REMEMBER && t < VANISH) {
        const fade = key(t, [[REMEMBER, 0.85], [cut('twist'), 0.45], [VANISH, 0.2]]);
        amount = fade * (0.55 + 0.45 * (hash(Math.floor(t * 24), 11) > 0.35 ? 1 : 0.2));
      }
      if (!visible) amount = 0;
      aura.update(t, amount, camera, { ignite: range(t, IGN, IGN + 0.55) });
      stage.outline.amount = amount;
      stage.outline.time = t;

      // grade: cold and dark for the warning, warm flash on ignition, white flash when he vanishes
      const dark = shot.mood === 'dark' ? 1 : 0;
      g.saturation.value = base.sat - 0.45 * dark;
      g.vignette.value = base.vig + 0.45 * dark;
      g.warm.value.copy(base.warm).lerp(new THREE.Vector3(0.62, 0.72, 0.95), dark);
      const ign = t > IGN ? Math.exp(-(t - IGN) * 7) : 0;
      const van = t > VANISH ? Math.exp(-(t - VANISH) * 5) : 0;
      g.flash.value = 0.12 * ign + 1.1 * van;
      g.flashColor.value.setRGB(1, 0.75, 0.45).lerp(new THREE.Color(1, 1, 1), van > ign ? 1 : 0);
      stage.bloom.strength = 0.4 + 0.45 * ign + 0.1 * Math.min(1, amount);

      head.getWorldPosition(headPos);
      stage.bokeh.uniforms.focus.value = camera.position.distanceTo(headPos);
    };
  },
};
