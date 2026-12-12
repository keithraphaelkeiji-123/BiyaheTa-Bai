// "The Stolen Power": ~60 s classroom story in the "In This Town" format (fast cuts, non-stop narration).
// Script: stories/stolen-power/script.json. Every beat is timed from the voiceover (timing.json).
// The classroom (web/src/scenes/school.glb) sits at x = +120; the playground stays at the origin for the ending.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { buildClip } from '../../../src/clip.js';
import { createAura, PALETTES } from '../aura.js';
import { AURA_LAYER } from '../auraOutline.js';
import { key, wobble, range, easeOut, easeIn, smooth } from '../timeline.js';
import timing from '../../../../stories/stolen-power/timing.json';
import schoolUrl from '../../../src/scenes/school.glb?url';
import playgroundUrl from '../../../src/scenes/playground.glb?url';

const MODELS = import.meta.glob('../../../src/models/{kai,leo,mia,kid1,kid2,kid3,teacher}.glb', { query: '?url', import: 'default', eager: true });
const FACE_URLS = import.meta.glob('../../../src/models/faces/*.jpg', { query: '?url', import: 'default', eager: true });

// ---------------------------------------------------------------- story clock
const sec = ms => ms / 1000;
const W = Object.fromEntries(Object.entries(timing.beats).map(([b, v]) => [b, Object.fromEntries(Object.entries(v.words).map(([w, ms]) => [w, sec(ms)]))]));
const L = Object.fromEntries(Object.entries(timing.beats).map(([b, v]) => [b, { s: sec(v.startMs), e: sec(v.endMs) }]));
const DURATION = sec(timing.durationMs);
const cut = b => (b === 'hook' ? 0 : L[b].s - 0.08);

const OX = 120;                                     // classroom offset (three.js x)
const C = (x, y, z) => [x + OX, y, z];              // classroom-local -> world
const ZOOM = [W.whoosh.whoosh - 0.1, L.except.s - 0.25];
const ORB = [W.fly.flew, W.into.me];
const RISE = W.now.fire - 0.15;                     // Kai rises with both powers
const OUTSIDE = cut('walk');
const KAI_DASH = [W.walk.walk + 0.35, W.walk.walk + 0.75];

// ---------------------------------------------------------------- helpers
const hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const inR = (t, a, b) => t >= a && t < b;
const add = (a, b) => a.map((v, i) => v + (b[i] || 0));
const faceAt = (list, t) => list.filter(([ft]) => ft <= t).pop()[1];
const lerp3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const yawTo = (from, to) => (Math.atan2(to[0] - from[0], to[2] - from[2]) * 180) / Math.PI;

// ---------------------------------------------------------------- poses
const SIT = { LeftLeg: [-90, 0, 3], RightLeg: [-90, 0, -3] };
const P = {
  rest:    { RightArm: [4, 0, -5], LeftArm: [4, 0, 5], Head: [0, 0, 0], Torso: [0, 0, 0], LeftLeg: [0, 0, 1], RightLeg: [0, 0, -1] },
  sit:     { ...SIT, RightArm: [-62, 0, -4], LeftArm: [-62, 0, 4], Torso: [6, 0, 0], Head: [4, 0, 0] },
  sitDown: { ...SIT, RightArm: [-62, 0, -4], LeftArm: [-62, 0, 4], Torso: [12, 0, 0], Head: [24, 0, 0] },
  sitThink:{ ...SIT, RightArm: [-160, 0, -28], LeftArm: [-62, 0, 4], Torso: [6, 0, -4], Head: [10, 0, -10] },
  sitHand: { ...SIT, RightArm: [-150, 0, -8], LeftArm: [-62, 0, 4], Torso: [2, 0, 0], Head: [-14, -10, 0] },
  sitLean: { ...SIT, RightArm: [-62, 0, -4], LeftArm: [-75, 0, 20], Torso: [6, 0, 14], Head: [0, 20, 10] },
  sitCheer:{ ...SIT, RightArm: [-160, 0, -20], LeftArm: [-160, 0, 20], Torso: [0, 0, 0], Head: [-10, 0, 0] },
  sitSmug: { ...SIT, RightArm: [-100, 0, 40], LeftArm: [-100, 0, -40], Torso: [-6, 0, 0], Head: [-8, 0, 0] },
  present: { RightArm: [-110, 0, -20], LeftArm: [4, 0, 6], Head: [-6, 0, 0] },
  oneUp:   { RightArm: [-172, 0, -6], LeftArm: [6, 0, 7], Head: [-6, 0, 0] },
  carry:   { RightArm: [-70, 0, -8], LeftArm: [-70, 0, 8], Head: [6, 0, 0] },
  write:   { RightArm: [-130, 0, -12], LeftArm: [4, 0, 6], Head: [-8, 0, 0] },
  angry:   { RightArm: [-80, 0, 30], LeftArm: [-80, 0, -30], Head: [4, 0, 0], Torso: [4, 0, 0] },
  point:   { LeftArm: [-92, 0, 38], RightArm: [6, 0, -8], Head: [-4, 20, 0], Torso: [-4, 10, 0] },
  dash:    { RightArm: [70, 0, -12], LeftArm: [70, 0, 12], Head: [-20, 0, 0], Torso: [32, 0, 0], LeftLeg: [-30, 0, 0], RightLeg: [25, 0, 0] },
  float:   { RightArm: [-14, 0, -42], LeftArm: [-14, 0, 42], Head: [-13, 0, 0], Torso: [-7, 0, 0], LeftLeg: [9, 0, 6], RightLeg: [-7, 0, -6] },
  sad:     { RightArm: [10, 0, -10], LeftArm: [10, 0, 10], Head: [16, 0, 0], Torso: [8, 0, 0] },
};
const BONES = ['RightArm', 'LeftArm', 'Head', 'Torso', 'LeftLeg', 'RightLeg'];
// hold each pose until ~0.3 s before the next one, so changes are quick instead of a slow drift
const poseKeys = (timeline, bone) => {
  const v = p => P[p][bone] ?? P.rest[bone];
  const out = [];
  timeline.forEach(([t, p, e], i) => {
    const prev = timeline[i - 1];
    if (prev && t - prev[0] > 0.45) out.push([t - 0.3, v(prev[1])]);
    out.push([t, v(p), e]);
  });
  return out;
};
const walkCycle = (t, speed = 1.4, amp = 28) => {
  const w = t * Math.PI * 2 * speed;
  return { LeftLeg: [-amp * Math.sin(w), 0, 0], RightLeg: [amp * Math.sin(w), 0, 0], LeftArm: [amp * Math.sin(w), 0, 0], RightArm: [-amp * Math.sin(w), 0, 0] };
};
const SEATED_ROOT = -0.5;

// seats (classroom-local x, z); everyone faces the chalkboard (+z)
const SEAT = { kid1: [-5.6, 1.6], kai: [0, 1.6], leo: [5.6, 1.6], kid2: [-5.6, -5.4], mia: [0, -5.4], kid3: [5.6, -5.4] };
const seatPos = n => C(SEAT[n][0], 0, SEAT[n][1]);
// head yaw that makes a seated student look at Kai
const lookAtKai = n => (n === 'kai' ? 0 : Math.max(-70, Math.min(70, yawTo([SEAT[n][0], 0, SEAT[n][1]], [0, 0, 1.6]))));
const STARE = [L.stare.s - 0.1, W.rem.down];

// Leo's invisible-speed loop around the room
const LOOP = new THREE.CatmullRomCurve3([[10, 0, 6.5], [3, 0, 8.5], [-10, 0, 6.5], [-11, 0, -8], [0, 0, -11], [11, 0, -8]].map(p => new THREE.Vector3(...C(...p))), true);
const loopAt = t => {
  const u = ((t - ZOOM[0]) * 0.42) % 1;
  const p = LOOP.getPointAt(u), q = LOOP.getPointAt((u + 0.01) % 1);
  return { pos: [p.x, 0, p.z], yaw: yawTo([p.x, 0, p.z], [q.x, 0, q.z]) };
};

// ---------------------------------------------------------------- cast
const studentFaces = { kid1: [[0, 'smile'], [L.quiz.s, 'serious'], [STARE[0], 'worried'], [STARE[1], 'serious']],
                       kid2: [[0, 'smile'], [L.quiz.s, 'serious'], [STARE[0], 'worried'], [STARE[1], 'serious']],
                       kid3: [[0, 'grin'], [L.quiz.s, 'serious'], [STARE[0], 'worried'], [STARE[1], 'serious']] };
const CAST = {
  kai: {
    skin: '',
    visible: t => t < OUTSIDE || inR(t, KAI_DASH[0] - 0.05, KAI_DASH[1] + 0.2),
    place: t => {
      if (t < OUTSIDE) return { pos: seatPos('kai'), yaw: 0 };
      const a = [-16, 0, -1.5], b = [16, 0, -1.5];   // behind Leo, so he stays clear in front
      return { pos: lerp3(a, b, range(t, KAI_DASH[0], KAI_DASH[1])), yaw: 90 };
    },
    poses: [[0, 'sit'], [L.blank.s, 'sitDown'], [W.blank.completely, 'sitThink'], [cut('whisper'), 'sit'], [W.whisper.melt, 'sit'],
      [L.glow.s, 'sitHand', easeOut], [W.rem.down - 0.2, 'sitHand'], [W.rem.down + 0.2, 'sit', easeOut], [RISE, 'sit'], [RISE + 0.35, 'float', easeOut],
      [OUTSIDE, 'dash'], [DURATION, 'dash']],
    layers: t => ({ Head: [0, inR(t, cut('whisper'), W.whisper.melt + 0.6) ? -28 : 0, 0], Torso: [1 * Math.sin(t * 2.6), 0, 0] }),
    root: t => [0, t < RISE ? SEATED_ROOT : t < OUTSIDE ? SEATED_ROOT + 1.6 * easeOut((t - RISE) / 0.8) + 0.06 * Math.sin(t * 4) : 0, 0],
    faces: [[0, 'smile'], [L.steal.s, 'worried'], [L.me.s, 'smile'], [W.me.fire, 'grin'], [L.quiz.s, 'worried'], [L.whisper.s, 'worried'],
      [L.glow.s, 'serious'], [L.rem.s, 'serious'], [L.whoosh.s, 'worried'], [L.fly.s, 'worried'], [W.into.me, 'smile'], [RISE, 'grin']],
    auras: [
      { palette: 'fire', amount: t => (inR(t, W.me.fire - 0.05, L.cool.s + 1.0) ? key(t, [[W.me.fire - 0.05, 0], [W.me.fire + 0.12, 1.0, easeOut], [L.cool.s + 1.0, 0]])
        : inR(t, L.glow.s, W.rem.down + 0.3) ? key(t, [[L.glow.s, 0], [L.glow.s + 0.3, 0.55], [W.rem.down, 0.5], [W.rem.down + 0.3, 0]])
        : inR(t, RISE, DURATION) ? key(t, [[RISE, 0.2], [RISE + 0.15, 1.1, easeOut], [RISE + 0.9, 0.85]]) : 0) },
      { palette: 'speed', outline: false, amount: t => (inR(t, W.into.me, DURATION) ? key(t, [[W.into.me, 0], [W.into.me + 0.3, 0.6], [RISE + 0.2, 0.9]]) : 0) },
    ],
    ghosts: [KAI_DASH],
  },
  leo: {
    skin: '_tan',
    visible: t => t < OUTSIDE || t >= OUTSIDE,
    place: t => {
      if (t >= OUTSIDE) return { pos: lerp3([-5.5, 0, 4], [1.5, 0, 4], range(t, OUTSIDE, DURATION)), yaw: 90 };
      if (inR(t, ZOOM[0], ZOOM[1])) return loopAt(t);
      return { pos: seatPos('leo'), yaw: 0 };
    },
    poses: [[0, 'sit'], [L.leo.s, 'sitSmug'], [L.mia.s, 'sit'], [cut('whisper'), 'sit'], [W.whisper.leaned ?? L.whisper.s + 0.4, 'sitLean', easeOut],
      [L.glow.s, 'sitLean'], [L.glow.s + 0.3, 'sit'], [ZOOM[0], 'sit'], [ZOOM[0] + 0.05, 'dash'], [ZOOM[1], 'dash'], [ZOOM[1] + 0.05, 'sitSmug'],
      [W.yell.leo, 'sitSmug'], [W.yell.leo + 0.25, 'sit'], [OUTSIDE, 'sad'], [DURATION, 'sad']],
    layers: t => {
      // sobbing: shoulders and head jerk with each sob, and every couple of seconds he wipes his eyes
      const crying = t >= L.fly.s + 0.3;
      const sob = crying ? Math.abs(Math.sin(t * 8.5)) * (0.6 + 0.4 * Math.sin(t * 1.3)) : 0;
      const wipe = crying ? Math.max(0, Math.sin(t * 2.3 - 1)) ** 2 : 0;
      const outside = t >= OUTSIDE;
      const base = outside ? { ...walkCycle(t, 0.9, 14) } : {};
      return {
        ...base,
        Head: [(outside ? 6 : 10) * (crying ? 1 : 0) + 7 * sob, 0, 0],
        Torso: [5 * sob, 0, 0],
        RightArm: add(base.RightArm ?? [0, 0, 0], [-(outside ? 140 : 80) * wipe, 0, 30 * wipe]),
        LeftArm: add(base.LeftArm ?? [0, 0, 0], [outside ? 0 : -10 * sob, 0, 0]),
      };
    },
    root: t => [0, t >= OUTSIDE || inR(t, ZOOM[0], ZOOM[1]) ? 0 : SEATED_ROOT, 0],
    faces: [[0, 'grin'], [L.quiz.s, 'serious'], [L.whisper.s, 'grin'], [ZOOM[1], 'grin'], [W.yell.leo, 'worried'], [L.fly.s + 0.3, 'sob']],
    auras: [{ palette: 'speed', amount: t => (inR(t, L.leo.s, L.mia.s) ? key(t, [[L.leo.s, 0], [W.leo.speed, 0.3], [W.leo.speed + 0.15, 0.9], [L.mia.s, 0.4]])
      : inR(t, ZOOM[0], ZOOM[1] + 0.2) ? 0.9 : inR(t, L.fly.s, ORB[0] + 0.2) ? key(t, [[L.fly.s, 0.2], [ORB[0], 1.2], [ORB[0] + 0.2, 0]]) : 0) }],
    ghosts: [ZOOM],
  },
  mia: {
    skin: '_tan',
    visible: t => t < OUTSIDE,
    place: () => ({ pos: seatPos('mia'), yaw: 0 }),
    poses: [[0, 'sit'], [L.yell.s, 'sit'], [L.yell.s + 0.25, 'point', easeOut], [L.fly.s, 'point'], [L.fly.s + 0.3, 'sit'], [DURATION, 'sit']],
    layers: t => ({ Head: [0, inR(t, STARE[0], STARE[1]) ? lookAtKai('mia') : 0, 0] }),
    root: t => [0, inR(t, L.yell.s + 0.1, L.fly.s + 0.2) ? 0 : SEATED_ROOT, 0],
    faces: [[0, 'smile'], [L.quiz.s, 'serious'], [STARE[0], 'worried'], [L.except.s, 'serious'], [L.yell.s, 'grin'], [L.fly.s, 'smile']],
    auras: [{ palette: 'instinct', amount: t => (inR(t, L.mia.s, L.me.s) ? key(t, [[L.mia.s, 0], [W.mia.minds, 0.7], [L.me.s, 0]])
      : inR(t, L.except.s, L.turn.s) ? key(t, [[L.except.s, 0], [L.except.s + 0.4, 0.6], [L.turn.s, 0]]) : 0) }],
  },
  teacher: {
    skin: '_brown',
    visible: t => t < OUTSIDE,
    place: t => {
      const front = C(0, 0, 11.6), board = C(-3.5, 0, 12.6), desk = C(-2.4, 0, 4.6);
      if (t < L.quiz.s) return { pos: front, yaw: 180 };
      if (t < W.quiz.hardest + 0.6) return { pos: lerp3(front, desk, smooth(range(t, L.quiz.s, W.quiz.hardest + 0.4))), yaw: yawTo(front, desk) };
      if (t < L.whisper.s) return { pos: desk, yaw: 120 };
      if (t < L.turn.s) return { pos: board, yaw: 0 };
      return { pos: board, yaw: key(t, [[L.turn.s, 0], [L.turn.s + 0.45, 180, easeOut]]) };
    },
    poses: [[0, 'present'], [L.rule.s, 'present'], [L.rule.s + 0.2, 'oneUp', easeOut], [L.steal.s, 'oneUp'], [L.steal.s + 0.3, 'rest'],
      [L.quiz.s, 'carry'], [L.whisper.s, 'carry'], [L.whisper.s + 0.2, 'write'], [L.turn.s, 'write'], [L.turn.s + 0.45, 'angry', easeOut], [DURATION, 'angry']],
    layers: t => (inR(t, L.quiz.s, W.quiz.hardest + 0.4) ? walkCycle(t) : inR(t, L.whisper.s + 0.2, L.turn.s) ? { RightArm: [8 * Math.sin(t * 9), 0, 6 * Math.sin(t * 6)] } : {}),
    root: () => [0, 0, 0],
    faces: [[0, 'smile'], [L.rule.s, 'serious'], [L.quiz.s, 'serious'], [L.turn.s, 'serious']],
    auras: [{ palette: 'instinct', outline: false, amount: t => (inR(t, W.hook.teacher, L.rule.s) ? key(t, [[W.hook.teacher, 0], [W.hook.superpower, 0.8], [L.rule.s, 0.3]]) : 0) }],
  },
};
for (const name of ['kid1', 'kid2', 'kid3']) {
  CAST[name] = {
    skin: { kid1: '_brown', kid2: '', kid3: '_tan' }[name],
    visible: t => t < OUTSIDE,
    place: () => ({ pos: seatPos(name), yaw: 0 }),
    poses: [[0, 'sit'], [L.cool.s, 'sit'], [L.cool.s + 0.25, 'sitCheer', easeOut], [L.quiz.s - 0.2, 'sitCheer'], [L.quiz.s, 'sit'], [DURATION, 'sit']],
    layers: t => ({ Head: [0, inR(t, STARE[0], STARE[1]) ? lookAtKai(name) * smooth(range(t, STARE[0], STARE[0] + 0.3)) : 0, 0],
      RightArm: [inR(t, L.cool.s + 0.25, L.quiz.s - 0.2) ? 18 * Math.sin(t * 8 + name.length) : 0, 0, 0] }),
    root: t => [0, SEATED_ROOT + (inR(t, L.cool.s + 0.25, L.quiz.s - 0.2) ? 0.12 * Math.abs(Math.sin(t * 8)) : 0), 0],
    faces: studentFaces[name],
  };
}

// ---------------------------------------------------------------- cameras (classroom-local unless world: true)
const S = (at, pos, tgt, fov, focus, extra = {}) => ({ at, pos, tgt, fov, focus, ...extra });
const SHOTS = [
  S(0, [[14, 9, 13.5], [12, 8.4, 13.5]], [[0, 3, -4], [0, 3, -4]], 55, 'teacher'),
  S(W.hook.teacher - 0.1, [[-2.5, 5.4, 4.5], [-2.0, 5.3, 5.5]], [[0, 5.0, 11.6], [0, 5.0, 11.6]], 46, 'teacher'),
  S(cut('rule'), [[1.4, 3.6, 6.8], [1.2, 3.7, 7.4]], [[0, 6.0, 11.6], [0, 6.0, 11.6]], 46, 'teacher'),
  S(cut('steal'), [[13.5, 4.4, 6.4], [12.6, 4.3, 6.0]], [[2.6, 3.9, 1.6], [2.6, 3.9, 1.6]], 42, 'kai'),
  S(W.steal.stolen - 0.08, [[-13.5, 4.4, 6.0], [-12.8, 4.3, 5.6]], [[3, 3.9, 1.6], [3, 3.9, 1.6]], 40, 'leo'),
  S(cut('leo'), [[6.2, 3.9, 8.0], [6.0, 3.9, 7.0]], [[5.6, 4.0, 1.6], [5.6, 4.0, 1.6]], 40, 'leo'),
  S(cut('mia'), [[1.9, 4.6, -1.7], [1.6, 4.5, -2.3]], [[0, 4.0, -5.4], [0, 4.0, -5.4]], 42, 'mia'),
  S(cut('me'), [[0.6, 3.8, 8.2], [0.4, 3.8, 7.2]], [[0, 4.0, 1.6], [0, 4.0, 1.6]], 40, 'kai'),
  S(cut('cool'), [[-9, 9.5, 13.8], [-8, 9.3, 13.8]], [[0, 2.6, -2], [0, 2.6, -2]], 58, 'kai'),
  S(W.cool.coolest, [[9, 8.6, 13.8], [8, 8.4, 13.8]], [[0, 2.8, -2], [0, 2.8, -2]], 58, 'kai'),
  S(cut('quiz'), [[4.5, 7.2, -9.5], [4.2, 7.0, -8.8]], [[-0.5, 4.4, 9.5], [-1.5, 4.2, 6.5]], 46, 'teacher'),
  S(W.quiz.hardest, [[6.8, 5.6, 9.0], [6.2, 5.5, 8.4]], [[-0.8, 3.6, 3.0], [-0.8, 3.6, 3.0]], 48, 'kai'),
  S(cut('blank'), [[0.9, 7.4, -0.6], [0.7, 7.2, -0.2]], [[0, 2.9, 3.4], [0, 2.9, 3.4]], 45, 'kai'),
  S(W.blank.completely, [[0, 3.8, 8.4], [0, 3.8, 6.8]], [[0, 4.0, 1.6], [0, 4.0, 1.6]], 36, 'kai'),
  S(cut('whisper'), [[12.8, 4.2, 5.8], [12.0, 4.2, 5.4]], [[2.8, 3.9, 1.6], [2.8, 3.9, 1.6]], 40, 'leo'),
  S(W.whisper.melt - 0.08, [[5.0, 3.9, 7.4], [4.8, 3.9, 6.6]], [[4.9, 4.0, 1.6], [4.9, 4.0, 1.6]], 40, 'leo'),
  S(cut('glow'), [[-2.8, 4.2, 8.0], [-2.4, 4.2, 7.2]], [[-0.6, 4.6, 1.6], [-0.6, 4.7, 1.6]], 44, 'kai'),
  S(cut('stare'), [[0, 8.6, 14.2], [0, 8.4, 14.0]], [[0, 2.6, -3], [0, 2.6, -3]], 64, 'kai'),
  S(cut('rem'), [[0.8, 3.8, 8.0], [0.5, 3.8, 7.0]], [[0, 4.0, 1.6], [0, 4.0, 1.6]], 40, 'kai'),
  S(cut('whoosh'), [[-16, 7, -13], [-15.4, 6.8, -12.4]], [[0, 3, 2], [0, 3, 2]], 52, 'kai'),
  S(cut('zoom'), [[16, 9.5, 13.6], [15.4, 9.2, 13.4]], [[0, 2.5, -2], [0, 2.5, -2]], 55, 'kai'),
  S(cut('fast'), [[-17.5, 9.2, 13.8], [-17.0, 9.0, 13.4]], [[1, 2.6, -2], [1, 2.6, -2]], 54, 'kai'),
  S(cut('except'), [[0.9, 4.4, -1.6], [0.6, 4.3, -2.4]], [[0, 4.0, -5.4], [0, 4.0, -5.4]], 40, 'mia'),
  S(cut('yell'), [[-3.2, 4.6, 4.2], [-2.8, 4.6, 3.6]], [[1.4, 4.8, -4.5], [1.4, 4.8, -4.5]], 50, 'mia'),
  S(W.yell.leo - 0.08, [[6.2, 3.9, 7.6], [6.0, 3.9, 6.8]], [[5.6, 4.0, 1.6], [5.6, 4.0, 1.6]], 40, 'leo'),
  S(cut('turn'), [[1.6, 5.0, 5.4], [1.4, 5.0, 6.2]], [[-3.5, 5.0, 12.6], [-3.5, 5.0, 12.6]], 44, 'teacher'),
  S(cut('fly'), [[6.2, 4.0, 8.2], [6.0, 4.0, 7.2]], [[5.6, 4.2, 1.6], [5.6, 4.2, 1.6]], 44, 'leo'),
  S(W.fly.flew - 0.05, [[2.8, 5.0, 12.0], [2.8, 5.2, 11.0]], [[3.4, 5.2, 1.6], [2.4, 5.4, 1.6]], 50, 'leo'),
  S(cut('into'), [[-2.4, 4.8, 9.6], [-2.0, 4.6, 8.8]], [[1.2, 4.8, 1.6], [0.3, 4.6, 1.6]], 50, 'kai'),
  S(W.into.next - 0.05, [[0.6, 3.8, 7.6], [0.4, 3.8, 6.8]], [[0, 4.0, 1.6], [0, 4.0, 1.6]], 40, 'kai'),
  S(cut('now'), [[1.6, 2.4, 7.8], [1.0, 2.5, 6.6]], [[0, 5.2, 1.6], [0, 5.6, 1.6]], 52, 'kai', { punch: RISE }),
  S(OUTSIDE, [[0.5, 2.8, 13.5], [0.2, 2.8, 12.6]], [[-1.2, 2.9, 4], [0.6, 2.9, 4]], 46, 'leo', { world: true }),
];
const shotAt = t => {
  let i = 0;
  while (i + 1 < SHOTS.length && t >= SHOTS[i + 1].at) i++;
  const end = i + 1 < SHOTS.length ? SHOTS[i + 1].at : DURATION;
  return { shot: SHOTS[i], u: (t - SHOTS[i].at) / (end - SHOTS[i].at) };
};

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

function quizTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 340;
  const g = c.getContext('2d');
  g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, 256, 340);
  g.fillStyle = '#1c1c22'; g.font = 'bold 34px sans-serif'; g.fillText('QUIZ', 20, 46);
  g.fillStyle = '#d33f49'; g.fillText('1.', 20, 100);
  g.strokeStyle = '#9aa0ad'; g.lineWidth = 4;
  for (let y = 130; y < 330; y += 34) { g.beginPath(); g.moveTo(20, y); g.lineTo(236, y); g.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export default {
  name: 'stolen-power',
  duration: DURATION,
  fps: timing.fps,
  stage: { sunDir: new THREE.Vector3(0.7, 0.62, 0.35) },

  async setup(stage) {
    const { scene, camera, sun } = stage;
    const gltf = new GLTFLoader();
    const [school, park] = await Promise.all([gltf.loadAsync(schoolUrl), gltf.loadAsync(playgroundUrl)]);
    for (const set of [school, park]) {
      set.scene.traverse(o => {
        if (!o.isMesh) return;
        o.receiveShadow = true;
        o.castShadow = !/Plaza|Lawn|ClassFloor|Glass|Ceiling(?!Light)/.test(o.name) && !o.userData.no_shadow;
        for (const m of [o.material].flat()) {
          if (m.map) m.map.anisotropy = 8;
          if (m.name === 'Slide') m.side = THREE.DoubleSide;
          if (m.name === 'Glass') { m.transparent = true; m.opacity = 0.12; m.depthWrite = false; }
        }
      });
    }
    school.scene.position.x = OX;
    scene.add(school.scene, park.scene);
    // classroom lights: soft fill under each ceiling panel (no shadows; the sun through the windows casts them)
    const fills = [];
    for (const x of [-10, 0, 10]) for (const z of [-6, 6]) {
      const l = new THREE.PointLight(0xfff4e6, 38, 0, 2);
      l.position.set(x + OX, 12.2, z);
      scene.add(l);
      fills.push(l);
    }

    // quiz papers on every desk once the teacher hands them out
    const paperMat = new THREE.MeshStandardMaterial({ map: quizTexture(), roughness: 0.9 });
    const papers = Object.values(SEAT).map(([x, z]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.0), paperMat);
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = 0.08 * (x / 8);
      m.position.set(x + OX, 3.02, z + 2.4);
      m.receiveShadow = true;
      scene.add(m);
      return m;
    });

    // the stolen power: a glowing orb with a short trail
    const orbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3.2, 0.8) });
    const orb = new THREE.Group();
    const trail = [];
    for (let i = 0; i < 8; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.42 * (1 - i / 10), 16, 12), i === 0 ? orbMat
        : new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, 0.4), transparent: true, opacity: 0.5 * (1 - i / 8), depthWrite: false, blending: THREE.AdditiveBlending }));
      trail.push(s);
      orb.add(s);
    }
    scene.add(orb);
    const orbAt = k => {
      const a = new THREE.Vector3(...C(5.6, 3.9, 1.6)), b = new THREE.Vector3(...C(0, 3.9, 1.6)), c = new THREE.Vector3(...C(2.8, 7.6, 2.6));
      const u = Math.max(0, Math.min(1, k));
      return a.clone().multiplyScalar((1 - u) ** 2).add(c.clone().multiplyScalar(2 * u * (1 - u))).add(b.clone().multiplyScalar(u * u));
    };

    const urls = Object.fromEntries(Object.entries(MODELS).map(([p, u]) => [p.split('/').pop().replace('.glb', ''), u]));
    const faceUrl = Object.fromEntries(Object.entries(FACE_URLS).map(([p, u]) => [p.split('/').pop().replace('.jpg', ''), u]));
    const tl = new THREE.TextureLoader();
    const faceCache = {};
    const face = async (kind, skin) => (faceCache[kind + skin] ??= await loadTex(tl, faceUrl[`face_${kind}${skin}`]));

    const actors = [];
    for (const [name, spec] of Object.entries(CAST)) {
      const model = (await gltf.loadAsync(urls[name])).scene;
      let faceMat;
      const meshes = [];
      model.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = o.receiveShadow = true;
        meshes.push(o);
        for (const m of [o.material].flat()) { if (m.name === 'Face') faceMat = m; if (m.map) m.map.anisotropy = 8; }
      });
      scene.add(model);
      const mixer = new THREE.AnimationMixer(model);
      const act = mixer.clipAction(clipFor(spec, model));
      act.setLoop(THREE.LoopOnce); act.clampWhenFinished = true; act.play();
      const faces = {};
      for (const [, kind] of spec.faces) faces[kind] = await face(kind, spec.skin);
      const auras = (spec.auras ?? []).map(a => {
        const au = createAura(model, { palette: PALETTES[a.palette], noise: stage.noise });
        scene.add(au.group);
        stage.hideForDepth.push(...au.depthHidden);
        return { ...a, au };
      });
      const ghosts = [];
      if (spec.ghosts) {
        const tint = name === 'kai' ? new THREE.Color(1.0, 0.45, 0.1) : new THREE.Color(1.0, 0.78, 0.15);
        for (let i = 0; i < 6; i++) {
          const g = cloneSkinned(model);
          g.traverse(o => {
            if (!o.isMesh) return;
            o.castShadow = o.receiveShadow = false;
            o.material = new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.32 * (1 - i / 6), depthWrite: false, blending: THREE.AdditiveBlending });
          });
          scene.add(g);
          const gm = new THREE.AnimationMixer(g);
          const ga = gm.clipAction(clipFor(spec, g));
          ga.setLoop(THREE.LoopOnce); ga.clampWhenFinished = true; ga.play();
          ghosts.push({ g, gm, lag: (i + 1) * 0.035 });
        }
      }
      actors.push({ name, spec, model, mixer, faceMat, faces, meshes, auras, ghosts });
    }

    const g = stage.grade.uniforms;
    const headPos = new THREE.Vector3();
    const place = (obj, spec, t) => {
      const p = spec.place(t);
      obj.position.set(...p.pos);
      obj.rotation.set(0, THREE.MathUtils.degToRad(p.yaw ?? 0), 0, 'YXZ');
    };
    const sunDir = stage.sky.material.uniforms.sunDir.value.clone();

    return function update(t) {
      t = Math.min(t, DURATION - 1e-4);
      const { shot, u } = shotAt(t);
      const outside = t >= OUTSIDE;
      const center = new THREE.Vector3(outside ? 0 : OX, 0, 0);
      sun.target.position.copy(center);
      sun.position.copy(center).addScaledVector(sunDir, 40);
      sun.target.updateMatrixWorld();
      for (const l of fills) l.visible = !outside;
      for (const p of papers) p.visible = !outside && t >= W.quiz.hardest + 0.3;

      // camera (hard cuts between shots, gentle move within each)
      const e = smooth(u) * 0.7 + u * 0.3;
      const off0 = shot.world ? [0, 0, 0] : [OX, 0, 0];
      const pos = new THREE.Vector3(...shot.pos[0]).lerp(new THREE.Vector3(...shot.pos[1]), e).add(new THREE.Vector3(...off0));
      const tgt = new THREE.Vector3(...shot.tgt[0]).lerp(new THREE.Vector3(...shot.tgt[1]), e).add(new THREE.Vector3(...off0));
      const impact = (at, k) => (t > at ? k * Math.exp(-(t - at) * 3.2) : 0);
      const shake = impact(W.me.fire, 0.08) + impact(W.whoosh.whoosh, 0.08) + impact(W.yell.leo, 0.06) + impact(ORB[1], 0.1) + impact(RISE, 0.16) + impact(KAI_DASH[0] + 0.15, 0.12);
      const off = new THREE.Vector3(wobble(t, 1, 9) * shake + wobble(t, 4, 0.5) * 0.04, wobble(t, 2, 9) * shake + wobble(t, 5, 0.45) * 0.04, 0);
      camera.position.copy(pos).add(off);
      camera.lookAt(tgt.add(off.multiplyScalar(0.6)));
      camera.fov = shot.punch ? key(t, [[0, shot.fov], [shot.punch, shot.fov], [shot.punch + 0.22, shot.fov - 6, easeOut]]) : shot.fov;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();

      let owner = null;
      for (const a of actors) {
        const vis = a.spec.visible(t);
        a.model.visible = vis;
        place(a.model, a.spec, t);
        a.mixer.setTime(t);
        a.faceMat.map = a.faces[faceAt(a.spec.faces, t)];
        for (const gh of a.ghosts) {
          const dashing = a.spec.ghosts.some(([s, f]) => inR(t, s, f + 0.15));
          gh.g.visible = vis && dashing;
          if (gh.g.visible) { place(gh.g, a.spec, t - gh.lag); gh.gm.setTime(Math.max(0, t - gh.lag)); }
        }
        for (const au of a.auras) {
          const amt = vis ? au.amount(t) : 0;
          au.au.update(t, amt, camera, { ignite: a.name === 'kai' && au.palette === 'fire' ? range(t, RISE, RISE + 0.55) : 0 });
          if (amt > 0.001 && au.outline !== false && (!owner || amt > owner.amt)) owner = { a, amt, palette: au.palette };
        }
      }
      for (const a of actors) for (const m of a.meshes) m.layers.disable(AURA_LAYER);
      if (owner) {
        for (const m of owner.a.meshes) m.layers.enable(AURA_LAYER);
        stage.outline.setPalette(PALETTES[owner.palette]);
      }
      stage.outline.amount = owner ? owner.amt : 0;
      stage.outline.time = t;

      // the orb leaves Leo and flies into Kai
      orb.visible = inR(t, ORB[0], ORB[1] + 0.1);
      if (orb.visible) {
        const k = range(t, ORB[0], ORB[1]);
        trail.forEach((s, i) => s.position.copy(orbAt(easeIn(Math.max(0, k - i * 0.025)) * 0.9 + Math.max(0, k - i * 0.025) * 0.1)));
      }

      const flash = Math.max(t > RISE ? Math.exp(-(t - RISE) * 6) * 0.9 : 0, t > ORB[1] ? Math.exp(-(t - ORB[1]) * 7) * 0.6 : 0);
      g.flash.value = flash * 0.22;
      g.flashColor.value.setRGB(1, 0.85, 0.5);
      stage.bloom.strength = 0.42 + 0.35 * flash + 0.1 * Math.min(1, stage.outline.amount);

      const subject = actors.find(a => a.name === shot.focus);
      subject.model.getObjectByName('Head').getWorldPosition(headPos);
      stage.bokeh.uniforms.focus.value = camera.position.distanceTo(headPos);
    };
  },
};
