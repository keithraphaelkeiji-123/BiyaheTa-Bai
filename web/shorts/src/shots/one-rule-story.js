// "One Rule": the full story (~33 s). Script and shot list: stories/one-rule-story/README.md.
// All beats are timed from the voiceover's word timings (stories/one-rule-story/timing.json).
// Coordinates are Three.js world units (studs): Y up, characters face +Z at rotation 0.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { buildClip } from '../../../src/clip.js';
import { createAura, PALETTES } from '../aura.js';
import { AURA_LAYER } from '../auraOutline.js';
import { key, wobble, range, easeOut, easeIn, smooth } from '../timeline.js';
import timing from '../../../../stories/one-rule-story/timing.json';
import playgroundUrl from '../../../src/scenes/playground.glb?url';

const MODELS = import.meta.glob('../../../src/models/{kai,leo,mia,kid1,kid2,kid3}.glb', { query: '?url', import: 'default', eager: true });
const FACE_URLS = import.meta.glob('../../../src/models/faces/*.jpg', { query: '?url', import: 'default', eager: true });

// ---------------------------------------------------------------- story clock
const sec = ms => ms / 1000;
const W = Object.fromEntries(Object.entries(timing.beats).map(([b, v]) => [b, Object.fromEntries(Object.entries(v.words).map(([w, ms]) => [w, sec(ms)]))]));
const L = Object.fromEntries(Object.entries(timing.beats).map(([b, v]) => [b, { s: sec(v.startMs), e: sec(v.endMs) }]));
const DURATION = sec(timing.durationMs);
const cut = b => (b === 'hook' ? 0 : L[b].s - 0.1);

const GO = W.race.win;                       // racers start
const DASH1 = [GO + 0.12, GO + 0.4];         // Leo's race dash (start, arrive)
const SLIP = W.slip.slipped;                 // Mia slips
const CATCH = W.again.caught;                // Leo catches her
const DASH2 = [CATCH - 0.32, CATCH];
const LEO_GLITCH = W.gone.vanished - 0.15;
const LEO_GONE = W.gone.vanished + 0.45;
const IGN = W.fire.fire;                     // Kai's fire
const REMEMBER = W.until.remembered;
const KAI_GLITCH = W.five.once;
const KAI_GONE = W.five.once + 0.55;

// ---------------------------------------------------------------- helpers
const hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const jit = (t, s) => Math.sin(t * 61 + s) * 0.6 + Math.sin(t * 97 + s * 2.3) * 0.4;
const inR = (t, a, b) => t >= a && t < b;
const add = (a, b) => a.map((v, i) => v + (b[i] || 0));
const glitchVisible = (t, a, b) => (t >= b ? false : t < a ? true : hash(Math.floor(t * 30), 3) > 0.15 + 0.7 * range(t, a, b));
const faceAt = (list, t) => list.filter(([ft]) => ft <= t).pop()[1];
const lerp3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const yawTo = (from, to) => (Math.atan2(to[0] - from[0], to[2] - from[2]) * 180) / Math.PI;

// ---------------------------------------------------------------- poses (degrees per bone)
const P = {
  rest:    { RightArm: [4, 0, -5], LeftArm: [4, 0, 5], Head: [0, 0, 0], Torso: [0, 0, 0], LeftLeg: [0, 0, 1], RightLeg: [0, 0, -1] },
  present: { RightArm: [-28, 0, -38], LeftArm: [-28, 0, 38], Head: [-5, 0, 0], Torso: [-3, 0, 0] },
  oneUp:   { RightArm: [-172, 0, -6], LeftArm: [6, 0, 7], Head: [-8, -8, 0], Torso: [-4, -6, 0] },
  inspect: { RightArm: [-76, 0, 13], LeftArm: [4, 0, 5], Head: [19, -15, 0], Torso: [3, -5, 0] },
  warn:    { RightArm: [8, 0, -8], LeftArm: [8, 0, 8], Head: [5, 0, 0], Torso: [4, 0, 0] },
  brace:   { RightArm: [12, 0, -21], LeftArm: [12, 0, 21], Head: [-2, 0, 0], Torso: [11, 0, 0] },
  flare:   { RightArm: [-14, 0, -42], LeftArm: [-14, 0, 42], Head: [-13, 0, 0], Torso: [-7, 0, 0], LeftLeg: [9, 0, 6], RightLeg: [-7, 0, -6] },
  fist:    { RightArm: [-165, 0, -18], LeftArm: [-14, 0, 42], Head: [-15, 8, 0], Torso: [-6, 4, 0], LeftLeg: [10, 0, 6], RightLeg: [-6, 0, -6] },
  droop:   { RightArm: [6, 0, -24], LeftArm: [6, 0, 24], Head: [3, 0, 0], Torso: [6, 0, 0], LeftLeg: [4, 0, 4], RightLeg: [2, 0, -4] },
  sad:     { RightArm: [10, 0, -16], LeftArm: [10, 0, 16], Head: [4, 0, 3], Torso: [3, 0, 0], LeftLeg: [3, 0, 3], RightLeg: [1, 0, -3] },
  point:   { RightArm: [-88, 0, 6], LeftArm: [4, 0, 6], Head: [-6, 6, 4], Torso: [-3, 4, 0] },
  ready:   { RightArm: [35, 0, -8], LeftArm: [-30, 0, 8], Head: [-12, 0, 0], Torso: [22, 0, 0], LeftLeg: [-22, 0, 2], RightLeg: [16, 0, -2] },
  dash:    { RightArm: [70, 0, -12], LeftArm: [70, 0, 12], Head: [-20, 0, 0], Torso: [32, 0, 0], LeftLeg: [-30, 0, 0], RightLeg: [25, 0, 0] },
  victory: { RightArm: [-160, 0, -18], LeftArm: [-160, 0, 18], Head: [-12, 0, 0], Torso: [-6, 0, 0] },
  catch:   { RightArm: [-82, 0, 10], LeftArm: [-82, 0, -10], Head: [10, 0, 0], Torso: [6, 0, 0] },
  wave:    { RightArm: [-10, 0, -150], LeftArm: [4, 0, 6], Head: [-6, 0, 0] },
  wobble:  { RightArm: [-20, 0, -90], LeftArm: [-20, 0, 90], Head: [-14, 0, 0], Torso: [-14, 0, 0] },
  fall:    { RightArm: [-160, 0, -30], LeftArm: [-160, 0, 30], Head: [-20, 0, 0], Torso: [-8, 0, 0], LeftLeg: [-25, 0, 6], RightLeg: [15, 0, -6] },
  held:    { RightArm: [-60, 0, -25], LeftArm: [-60, 0, 25], Head: [-14, 0, 0], LeftLeg: [-35, 0, 3], RightLeg: [-30, 0, -3] },
  lookUp:  { RightArm: [10, 0, -8], LeftArm: [10, 0, 8], Head: [-18, 0, 0], Torso: [-2, 0, 0] },
  cheer:   { RightArm: [-160, 0, -20], LeftArm: [-160, 0, 20], Head: [-12, 0, 0] },
  shock:   { RightArm: [-40, 0, -30], LeftArm: [-40, 0, 30], Head: [-6, 0, 0], Torso: [-4, 0, 0] },
};
const BONES = ['RightArm', 'LeftArm', 'Head', 'Torso', 'LeftLeg', 'RightLeg'];
const poseKeys = (timeline, bone) => timeline.map(([t, p, e]) => [t, P[p][bone] ?? P.rest[bone], e]);
const run = (t, t0, speed = 2.3, amp = 45) => {   // run cycle layer
  const w = (t - t0) * Math.PI * 2 * speed;
  return { LeftLeg: [-amp * Math.sin(w), 0, 0], RightLeg: [amp * Math.sin(w), 0, 0],
           LeftArm: [amp * 1.1 * Math.sin(w), 0, 0], RightArm: [-amp * 1.1 * Math.sin(w), 0, 0], Torso: [12, 0, 0] };
};
const cheering = (t, seed) => {                    // jumping, arms pumping
  const w = t * 7 + seed;
  return { RightArm: [22 * Math.sin(w), 0, 0], LeftArm: [22 * Math.sin(w + Math.PI), 0, 0], Head: [6 * Math.sin(w), 0, 0] };
};
const hop = (t, seed) => 0.55 * Math.abs(Math.sin(t * 7 + seed));

// ---------------------------------------------------------------- the cast
// Each actor: place(t) -> {pos, yaw, rx}, pose timeline, extra layers, faces, visibility.
const KAI_SPOT = [0, 0, 0];
const CROWD = { kid1: [-3.6, 0, -2.2], kid2: [3.8, 0, -1.6], kid3: [-4.6, 0, 1.2], mia: [4.4, 0, 1.6] };
const TRACK_Z = { kid1: 3.4, leo: 5.0, kid3: 6.6 };
const START_X = -7, FINISH_X = 9;
// the fall happens off the open front of the second play tower (deck top 3.18, front edge at z = -14.5)
const DECK = [9.0, 3.18, -14.75], MIA_HELD = [9.0, 1.2, -13.2], LEO_CATCH = [9.0, 0, -12.2];
const kaiTrem = t => (inR(t, L.today.s + 0.3, IGN) ? range(t, L.today.s + 0.3, IGN) : 0);
const act3 = t => t >= cut('cheer');

const CAST = {
  kai: {
    skin: '',
    visible: t => (t < cut('leo') || t >= cut('today')) && glitchVisible(t, KAI_GLITCH, KAI_GONE),
    place: () => ({ pos: KAI_SPOT, yaw: 0 }),
    poses: [
      [0, 'rest'], [L.hook.s + 0.3, 'rest'], [L.hook.s + 0.7, 'present', easeOut], [cut('rule'), 'present'],
      [cut('rule') + 0.001, 'rest'], [cut('rule') + 0.2, 'oneUp', easeOut], [cut('once'), 'oneUp'],
      [cut('once') + 0.001, 'inspect'], [cut('warn'), 'inspect'], [cut('warn') + 0.001, 'warn'], [cut('leo'), 'warn'],
      [cut('today'), 'rest'], [L.today.s + 0.35, 'brace'], [IGN, 'brace'], [IGN + 0.16, 'flare', easeOut],
      [cut('cheer'), 'flare'], [cut('cheer') + 0.25, 'fist', easeOut], [cut('until'), 'fist'], [REMEMBER + 0.15, 'droop'],
      [cut('five'), 'droop'], [cut('five') + 0.001, 'sad'], [DURATION, 'sad'],
    ],
    layers: t => ({
      Torso: [1.2 * Math.sin(t * 2.6), 0, kaiTrem(t) * 1.6 * jit(t, 1)],
      Head: [kaiTrem(t) * 2.5 * jit(t, 2), kaiTrem(t) * 2 * jit(t, 3) + (inR(t, W.warn.forever - 0.5, cut('leo')) ? 7 * Math.sin((t - W.warn.forever) * 16) * range(t, W.warn.forever - 0.5, W.warn.forever) : 0), 0],
      RightArm: [kaiTrem(t) * 5 * jit(t, 4) + (inR(t, cut('cheer') + 0.25, cut('until')) ? 10 * Math.sin((t - cut('cheer')) * 12) : 0), 0, 0],
      LeftArm: [kaiTrem(t) * 5 * jit(t, 6), 0, 0],
    }),
    root: t => {
      const up = t < IGN ? 0 : 1.0 * easeOut((t - IGN) / 1.6) - 0.25 * smooth(range(t, REMEMBER, cut('five') + 0.6))
        + 0.07 * Math.sin((t - IGN) * 4.2) * range(t, IGN + 0.3, IGN + 0.8);
      return [inR(t, KAI_GLITCH, KAI_GONE) ? (hash(Math.floor(t * 30), 7) - 0.5) * 0.5 : 0, up, 0];
    },
    faces: [[0, 'smile'], [cut('rule'), 'serious'], [cut('once'), 'worried'], [W.warn.forever, 'cry'],
      [cut('today'), 'serious'], [IGN - 0.03, 'grin'], [REMEMBER + 0.1, 'worried'], [cut('five'), 'cry']],
    aura: { palette: 'fire', amount: t => {
      if (t >= L.today.s && t < IGN - 0.04) return 0.12 * kaiTrem(t);
      if (t >= IGN - 0.04 && t < REMEMBER) return key(t, [[IGN - 0.04, 0.15], [IGN + 0.12, 1.15, easeOut], [IGN + 0.7, 0.85]]);
      if (t >= REMEMBER && t < KAI_GONE) return key(t, [[REMEMBER, 0.85], [cut('five'), 0.45], [KAI_GONE, 0.2]]) * (hash(Math.floor(t * 24), 11) > 0.35 ? 1 : 0.3);
      return 0;
    } },
  },

  leo: {
    skin: '_tan',
    visible: t => (inR(t, cut('leo'), cut('slip')) || inR(t, DASH2[0] - 0.05, LEO_GONE)) && glitchVisible(t, LEO_GLITCH, LEO_GONE),
    place: t => {
      if (t < cut('race')) return { pos: [0, 0, 0], yaw: -8 };
      if (t < cut('slip')) {
        const s = [START_X, 0, TRACK_Z.leo], f = [FINISH_X, 0, TRACK_Z.leo];
        if (t < DASH1[0]) return { pos: s, yaw: 90 };
        if (t < DASH1[1]) return { pos: lerp3(s, f, easeIn(range(t, DASH1[0], DASH1[1])) * 0.9 + range(t, DASH1[0], DASH1[1]) * 0.1), yaw: 90 };
        return { pos: f, yaw: key(t, [[DASH1[1], 90], [DASH1[1] + 0.35, 30, easeOut]]) };
      }
      const s = [1.5, 0, -6.5];
      if (t < DASH2[1]) return { pos: lerp3(s, LEO_CATCH, range(t, DASH2[0], DASH2[1]) ** 1.5), yaw: yawTo(s, LEO_CATCH) };
      return { pos: LEO_CATCH, yaw: key(t, [[DASH2[1], yawTo(s, LEO_CATCH)], [DASH2[1] + 0.2, 180, easeOut]]) };
    },
    poses: [
      [cut('leo'), 'rest'], [W.leo.leo - 0.1, 'rest'], [W.leo.leo + 0.15, 'point', easeOut], [cut('race'), 'point'],
      [cut('race') + 0.001, 'ready'], [DASH1[0], 'ready'], [DASH1[0] + 0.05, 'dash'], [DASH1[1], 'dash'],
      [DASH1[1] + 0.25, 'victory', easeOut], [cut('slip'), 'victory'],
      [DASH2[0], 'dash'], [DASH2[1], 'dash'], [DASH2[1] + 0.15, 'catch', easeOut], [W.gone.then + 0.4, 'catch'],
      [W.gone.just, 'rest'], [DURATION, 'rest'],
    ],
    layers: t => (inR(t, W.race.everyone, cut('slip')) ? cheering(t, 0.4) : {}),
    root: t => [inR(t, LEO_GLITCH, LEO_GONE) ? (hash(Math.floor(t * 30), 9) - 0.5) * 0.5 : 0, inR(t, W.race.everyone, cut('slip')) ? hop(t, 0.4) : 0, 0],
    faces: [[0, 'grin'], [cut('race'), 'serious'], [DASH1[1] + 0.1, 'grin'], [cut('slip'), 'serious'], [W.gone.then, 'smile']],
    aura: { palette: 'speed', amount: t => {
      if (t < cut('race')) return inR(t, cut('leo'), cut('race')) ? key(t, [[cut('leo'), 0.25], [W.leo.speed, 0.3], [W.leo.speed + 0.12, 0.95, easeOut], [cut('race'), 0.7]]) : 0;
      if (t < cut('slip')) return key(t, [[DASH1[0] - 0.05, 0.2], [DASH1[0], 1.0], [DASH1[1] + 0.3, 0.9], [DASH1[1] + 1.2, 0.35]]);
      if (t < LEO_GONE) return key(t, [[DASH2[0] - 0.05, 0.2], [DASH2[0], 1.0], [DASH2[1] + 0.4, 0.6], [LEO_GLITCH, 0.35]]) * (t > LEO_GLITCH && hash(Math.floor(t * 24), 5) < 0.4 ? 0.2 : 1);
      return 0;
    } },
    ghosts: [DASH1, DASH2],
  },

  mia: {
    skin: '_tan', scale: 0.82,
    visible: t => inR(t, W.race.race, cut('slip')) || inR(t, cut('slip'), cut('today')) || act3(t),
    place: t => {
      if (t < cut('slip')) return { pos: [11.0, 0, 1.5], yaw: -15 };
      if (t < SLIP) return { pos: [DECK[0], DECK[1], DECK[2] + 0.2 * range(t, W.slip.his, SLIP)], yaw: 0, rx: inR(t, W.slip.his, SLIP) ? 8 * Math.sin(t * 13) : 0 };
      if (t < CATCH) {
        const k = range(t, SLIP, CATCH);
        return { pos: [DECK[0], DECK[1] + (MIA_HELD[1] - DECK[1]) * k ** 1.7, DECK[2] + 0.2 + (MIA_HELD[2] - DECK[2] - 0.2) * smooth(k)], yaw: 0, rx: 55 * smooth(k) };
      }
      if (t < cut('today')) {
        const down = range(t, W.gone.then, W.gone.then + 0.6);
        return { pos: [MIA_HELD[0], MIA_HELD[1] * (1 - smooth(down)), MIA_HELD[2]], yaw: key(t, [[W.gone.vanished, 0], [W.gone.vanished + 0.5, 55, easeOut]]), rx: 55 * (1 - smooth(range(t, CATCH, CATCH + 0.35))) };
      }
      return { pos: CROWD.mia, yaw: yawTo(CROWD.mia, KAI_SPOT) };
    },
    poses: [
      [0, 'cheer'], [cut('slip'), 'cheer'], [cut('slip') + 0.001, 'wave'], [W.slip.his, 'wave'], [W.slip.his + 0.2, 'wobble', easeOut],
      [SLIP, 'wobble'], [SLIP + 0.2, 'fall', easeOut], [CATCH, 'fall'], [CATCH + 0.2, 'held', easeOut], [W.gone.then + 0.3, 'held'],
      [W.gone.then + 0.6, 'rest'], [W.gone.vanished + 0.3, 'lookUp'], [cut('today'), 'lookUp'],
      [cut('cheer'), 'cheer'], [cut('until'), 'cheer'], [KAI_GONE, 'cheer'], [KAI_GONE + 0.2, 'shock', easeOut], [DURATION, 'shock'],
    ],
    layers: t => {
      if (t < cut('slip')) return cheering(t, 1.3);
      if (inR(t, cut('slip'), W.slip.his)) return { RightArm: [0, 0, 25 * Math.sin(t * 10)] };
      if (inR(t, W.slip.his, SLIP)) return { RightArm: [0, 0, 40 * Math.sin(t * 14)], LeftArm: [0, 0, -40 * Math.sin(t * 14)] };
      if (inR(t, SLIP, CATCH)) return { LeftLeg: [20 * Math.sin(t * 9), 0, 0], RightLeg: [-20 * Math.sin(t * 9), 0, 0] };
      if (act3(t) && t < KAI_GONE) return cheering(t, 2.1);
      return {};
    },
    root: t => [0, (t < cut('slip') || (act3(t) && t < KAI_GONE)) ? hop(t, 1.3) : 0, 0],
    faces: [[0, 'grin'], [cut('slip'), 'smile'], [W.slip.his + 0.1, 'worried'], [SLIP, 'cry'], [CATCH + 0.1, 'smile'],
      [W.gone.vanished + 0.3, 'cry'], [cut('cheer'), 'grin'], [KAI_GONE, 'worried']],
  },
};

// crowd kids: racers in the race, cheering around Kai in act 3
for (const [name, skin, seed] of [['kid1', '_brown', 0.7], ['kid2', '', 2.2], ['kid3', '_tan', 3.1]]) {
  const racer = name !== 'kid2';
  CAST[name] = {
    skin,
    visible: t => inR(t, cut('race'), cut('slip')) || act3(t),
    place: t => {
      if (t >= cut('slip')) return { pos: CROWD[name], yaw: yawTo(CROWD[name], KAI_SPOT) };
      if (!racer) return { pos: [6.6, 0, 1.2], yaw: 15 };
      const x = t < GO ? START_X : START_X + 6.5 * (t - GO) - 1.2 * (1 - Math.exp(-(t - GO) * 3));
      return { pos: [x, 0, TRACK_Z[name]], yaw: 90 };
    },
    poses: racer
      ? [[cut('race'), 'ready'], [GO, 'ready'], [GO + 0.15, 'rest'], [cut('slip'), 'rest'], [cut('cheer'), 'cheer'], [KAI_GONE, 'cheer'], [KAI_GONE + 0.2, 'shock', easeOut], [DURATION, 'shock']]
      : [[0, 'cheer'], [KAI_GONE, 'cheer'], [KAI_GONE + 0.2, 'shock', easeOut], [DURATION, 'shock']],
    layers: t => {
      if (racer && inR(t, GO, cut('slip'))) return run(t, GO);
      if ((!racer && t < cut('slip') && t > W.race.everyone - 0.2) || (act3(t) && t < KAI_GONE)) return cheering(t, seed);
      return {};
    },
    root: t => [0, (racer && inR(t, GO, cut('slip'))) ? 0.15 * Math.abs(Math.sin((t - GO) * Math.PI * 2.3)) : ((!racer && t < cut('slip') && t > W.race.everyone - 0.2) || (act3(t) && t < KAI_GONE)) ? hop(t, seed) : 0, 0],
    faces: [[0, racer ? 'serious' : 'grin'], [cut('slip'), 'grin'], [KAI_GONE, 'worried']],
  };
}

// ---------------------------------------------------------------- cameras
const SHOTS = [
  { at: cut('hook'), pos: [[2.6, 2.6, 13.5], [1.5, 2.7, 11.4]], tgt: [[0, 2.9, 0], [0, 3.0, 0]], fov: 52, focus: 'kai' },
  { at: cut('rule'), pos: [[-2.4, 2.1, 8.6], [-2.0, 2.2, 7.7]], tgt: [[0, 4.3, 0], [0, 4.4, 0]], fov: 50, focus: 'kai' },
  { at: cut('once'), pos: [[3.4, 3.7, 7.4], [2.9, 3.7, 6.5]], tgt: [[-0.7, 3.75, 0.6], [-0.7, 3.85, 0.6]], fov: 46, focus: 'kai' },
  { at: cut('warn'), pos: [[0.5, 4.45, 5.0], [0.3, 4.5, 4.0]], tgt: [[0, 4.55, 0], [0, 4.58, 0]], fov: 42, focus: 'kai', mood: 'dark' },
  { at: cut('leo'), pos: [[-1.6, 2.9, 10.5], [-0.9, 3.1, 8.4]], tgt: [[0, 3.3, 0], [0, 3.6, 0]], fov: 48, focus: 'leo' },
  { at: cut('race'), pos: [[3.6, 2.4, 6.4], [2.8, 2.4, 6.2]], tgt: [[-7.0, 2.7, 5.0], [-6.4, 2.7, 5.0]], fov: 46, focus: 'leo' },
  { at: W.race.race, pos: [[11.8, 3.0, 18.0], [11.3, 3.1, 16.6]], tgt: [[8.8, 3.0, 3.6], [8.8, 3.2, 3.6]], fov: 50, focus: 'leo' },
  { at: cut('slip'), pos: [[15.6, 1.8, -6.8], [15.0, 1.8, -7.8]], tgt: [[9.2, 3.9, -14.8], [9.1, 3.3, -14.2]], fov: 50, focus: 'mia' },
  { at: cut('again'), pos: [[20.2, 3.4, -11.6], [19.0, 3.3, -12.0]], tgt: [[9.0, 3.3, -13.0], [9.0, 3.0, -12.9]], fov: 48, focus: 'mia' },
  { at: cut('gone'), pos: [[17.4, 3.3, -7.2], [16.4, 3.2, -8.0]], tgt: [[9.0, 2.9, -12.8], [9.0, 2.6, -12.9]], fov: 46, focus: 'mia' },
  { at: cut('today'), pos: [[1.2, 2.4, 10.4], [0.6, 2.5, 9.0]], tgt: [[0, 3.0, 0], [0, 3.3, 0]], fov: 50, focus: 'kai', punch: IGN },
  { at: cut('cheer'), path: [[3.6, 1.2, 8.6], [0.6, 0.9, 9.4], [-3.2, 1.3, 8.4]], tgt: [[0, 4.3, 0], [0, 4.4, 0]], fov: 50, focus: 'kai' },
  { at: cut('until'), pos: [[0.4, 5.15, 6.0], [0.25, 5.15, 4.6]], tgt: [[0, 5.4, 0], [0, 5.4, 0]], fov: 42, focus: 'kai' },
  { at: cut('five'), pos: [[0.2, 3.6, 11.5], [0, 3.7, 10.2]], tgt: [[0, 3.6, 0], [0, 3.7, 0]], fov: 48, focus: 'kai' },
];
const shotAt = t => {
  let i = 0;
  while (i + 1 < SHOTS.length && t >= SHOTS[i + 1].at) i++;
  const end = i + 1 < SHOTS.length ? SHOTS[i + 1].at : DURATION;
  return { shot: SHOTS[i], u: (t - SHOTS[i].at) / (end - SHOTS[i].at) };
};

// ---------------------------------------------------------------- build an actor's clip from its spec
function clipFor(spec, model) {
  const def = { name: 'story', duration: DURATION, fps: 60, bones: {} };
  for (const b of BONES) {
    const keys = poseKeys(spec.poses, b);
    def.bones[b] = { rot: t => add(key(t, keys), (spec.layers?.(t) ?? {})[b] ?? [0, 0, 0]) };
  }
  def.bones.Root = { pos: t => spec.root?.(t) ?? [0, 0, 0] };
  return buildClip(def, model);
}

function loadTex(loader, url) {
  return new Promise(res => loader.load(url, tx => { tx.flipY = false; tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; res(tx); }));
}

export default {
  name: 'one-rule-story',
  duration: DURATION,
  fps: timing.fps,
  stage: { sunDir: new THREE.Vector3(0.62, 0.72, 0.5) },

  async setup(stage) {
    const { scene, camera } = stage;
    const gltf = new GLTFLoader();
    const set = await gltf.loadAsync(playgroundUrl);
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

    const urls = Object.fromEntries(Object.entries(MODELS).map(([p, u]) => [p.split('/').pop().replace('.glb', ''), u]));
    const faceUrl = Object.fromEntries(Object.entries(FACE_URLS).map(([p, u]) => [p.split('/').pop().replace('.jpg', ''), u]));
    const tl = new THREE.TextureLoader();
    const faceCache = {};
    const face = async (kind, skin) => (faceCache[kind + skin] ??= await loadTex(tl, faceUrl[`face_${kind}${skin}`]));

    stage.outline.setPalette(PALETTES.fire);
    const actors = [];
    for (const [name, spec] of Object.entries(CAST)) {
      const model = (await gltf.loadAsync(urls[name])).scene;
      let faceMat;
      const meshes = [];
      model.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = o.receiveShadow = true;
        meshes.push(o);
        for (const m of [o.material].flat()) {
          if (m.name === 'Face') faceMat = m;
          if (m.map) m.map.anisotropy = 8;
        }
      });
      model.scale.setScalar(spec.scale ?? 1);
      scene.add(model);
      const clip = clipFor(spec, model);
      const mixer = new THREE.AnimationMixer(model);
      const act = mixer.clipAction(clip);
      act.setLoop(THREE.LoopOnce);
      act.clampWhenFinished = true;
      act.play();
      const faces = {};
      for (const [, kind] of spec.faces) faces[kind] = await face(kind, spec.skin);

      let aura = null;
      if (spec.aura) {
        aura = createAura(model, { palette: PALETTES[spec.aura.palette], noise: stage.noise });
        scene.add(aura.group);
        stage.hideForDepth.push(...aura.depthHidden);
      }

      // speed afterimages: additive clones replaying the pose a few frames behind
      const ghosts = [];
      if (spec.ghosts) {
        for (let i = 0; i < 6; i++) {
          const g = cloneSkinned(model);
          g.traverse(o => {
            if (!o.isMesh) return;
            o.castShadow = o.receiveShadow = false;
            o.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.78, 0.15), transparent: true, opacity: 0.32 * (1 - i / 6),
              depthWrite: false, blending: THREE.AdditiveBlending });
          });
          scene.add(g);
          const gm = new THREE.AnimationMixer(g);
          const ga = gm.clipAction(clipFor(spec, g));
          ga.setLoop(THREE.LoopOnce);
          ga.clampWhenFinished = true;
          ga.play();
          ghosts.push({ g, gm, lag: (i + 1) * 0.03 });
        }
      }
      actors.push({ name, spec, model, mixer, faceMat, faces, meshes, aura, ghosts });
    }

    const g = stage.grade.uniforms;
    const base = { sat: g.saturation.value, vig: g.vignette.value, warm: g.warm.value.clone() };
    const headPos = new THREE.Vector3();
    const place = (obj, spec, t) => {
      const p = spec.place(t);
      obj.position.set(...p.pos);
      obj.rotation.set(THREE.MathUtils.degToRad(p.rx ?? 0), THREE.MathUtils.degToRad(p.yaw ?? 0), 0, 'YXZ');
    };

    return function update(t) {
      t = Math.min(t, DURATION - 1e-4);
      const { shot, u } = shotAt(t);

      // camera
      const e = smooth(u) * 0.7 + u * 0.3;
      let pos;
      if (shot.path) {
        const pts = shot.path.map(p => new THREE.Vector3(...p));
        pos = new THREE.CatmullRomCurve3(pts).getPoint(e);
      } else pos = new THREE.Vector3(...shot.pos[0]).lerp(new THREE.Vector3(...shot.pos[1]), e);
      const tgt = new THREE.Vector3(...shot.tgt[0]).lerp(new THREE.Vector3(...shot.tgt[1]), e);
      const impact = (at, k = 0.17) => (t > at ? k * Math.exp(-(t - at) * 3.2) : 0);
      const shake = impact(IGN) + impact(DASH1[1], 0.08) + impact(DASH2[1], 0.1) + impact(LEO_GONE, 0.1) + impact(KAI_GONE, 0.12)
        + kaiTrem(t) * 0.03 + (inR(t, KAI_GLITCH, KAI_GONE) || inR(t, LEO_GLITCH, LEO_GONE) ? 0.05 : 0);
      const off = new THREE.Vector3(wobble(t, 1, 9) * shake + wobble(t, 4, 0.5) * 0.045, wobble(t, 2, 9) * shake + wobble(t, 5, 0.45) * 0.045, 0);
      camera.position.copy(pos).add(off);
      camera.lookAt(tgt.add(off.multiplyScalar(0.6)));
      camera.fov = shot.punch ? key(t, [[0, shot.fov], [shot.punch, shot.fov], [shot.punch + 0.22, shot.fov - 6, easeOut]]) : shot.fov;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();

      // actors
      let auraOwner = null;
      for (const a of actors) {
        const vis = a.spec.visible(t);
        a.model.visible = vis;
        place(a.model, a.spec, t);
        a.mixer.setTime(t);
        a.faceMat.map = a.faces[faceAt(a.spec.faces, t)];
        for (const gh of a.ghosts) {
          const tl2 = t - gh.lag;
          const dashing = a.spec.ghosts.some(([s, f]) => inR(t, s, f + 0.18));
          gh.g.visible = vis && dashing;
          if (gh.g.visible) { place(gh.g, a.spec, tl2); gh.g.scale.copy(a.model.scale); gh.gm.setTime(Math.max(0, tl2)); }
        }
        if (a.aura) {
          const amt = vis ? a.spec.aura.amount(t) : 0;
          a.aura.update(t, amt, camera, { ignite: a.name === 'kai' ? range(t, IGN, IGN + 0.55) : 0 });
          if (amt > 0.001) auraOwner = { a, amt };
        }
      }
      // the screen-space outline aura follows whoever is powered up right now
      for (const a of actors) for (const m of a.meshes) m.layers.disable(AURA_LAYER);
      if (auraOwner) {
        for (const m of auraOwner.a.meshes) m.layers.enable(AURA_LAYER);
        stage.outline.setPalette(PALETTES[auraOwner.a.spec.aura.palette]);
      }
      stage.outline.amount = auraOwner ? auraOwner.amt : 0;
      stage.outline.time = t;

      // grade: dark warning shot, flashes for ignition and vanishings
      const dark = shot.mood === 'dark' ? 1 : 0;
      g.saturation.value = base.sat - 0.45 * dark;
      g.vignette.value = base.vig + 0.45 * dark;
      g.warm.value.copy(base.warm).lerp(new THREE.Vector3(0.62, 0.72, 0.95), dark);
      const ign = t > IGN ? Math.exp(-(t - IGN) * 7) : 0;
      const van = Math.max(t > KAI_GONE ? Math.exp(-(t - KAI_GONE) * 5) : 0, t > LEO_GONE ? 0.8 * Math.exp(-(t - LEO_GONE) * 5) : 0);
      g.flash.value = 0.12 * ign + 1.1 * van;
      g.flashColor.value.setRGB(1, 0.75, 0.45).lerp(new THREE.Color(1, 1, 1), van > ign ? 1 : 0);
      stage.bloom.strength = 0.4 + 0.45 * ign + 0.1 * Math.min(1, stage.outline.amount);

      const subject = actors.find(a => a.name === shot.focus);
      subject.model.getObjectByName('Head').getWorldPosition(headPos);
      stage.bokeh.uniforms.focus.value = camera.position.distanceTo(headPos);
    };
  },
};
