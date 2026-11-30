import * as THREE from 'three';

/**
 * Turn a simple animation description into a THREE.AnimationClip.
 *
 * def = {
 *   name: 'walk',
 *   duration: 1.0,          // seconds
 *   loop: true,             // false = play once and hold the last pose
 *   fps: 30,                // sampling rate for function tracks (optional)
 *   bones: {
 *     LeftArm: {
 *       rot: t => [x, y, z],          // degrees, function of time t (0..duration)
 *       // or keyframes: rot: [[0, x,y,z], [0.5, x,y,z], ...]
 *       pos: t => [dx, dy, dz],       // offset from the rest position, in studs
 *     },
 *   },
 * }
 *
 * Axes (every bone's rest rotation is identity, character faces +Z):
 *   x: limbs swing  (negative = forward, positive = back); Head: positive = nod down
 *   y: twist        (positive = turn to the character's left)
 *   z: sideways     (LeftArm positive = raise out, RightArm negative = raise out)
 */
const D2R = Math.PI / 180;

function sample(spec, duration, fps) {
  if (typeof spec === 'function') {
    const n = Math.max(2, Math.round(duration * fps) + 1);
    const times = [];
    const values = [];
    for (let i = 0; i < n; i++) {
      const t = (i / (n - 1)) * duration;
      times.push(t);
      values.push(spec(t));
    }
    return { times, values };
  }
  return { times: spec.map(k => k[0]), values: spec.map(k => k.slice(1)) };
}

export function buildClip(def, model) {
  const fps = def.fps ?? 30;
  const tracks = [];
  const e = new THREE.Euler();
  const q = new THREE.Quaternion();

  for (const [boneName, spec] of Object.entries(def.bones)) {
    const bone = model.getObjectByName(boneName);
    if (!bone) {
      console.warn(`[${def.name}] bone "${boneName}" not found`);
      continue;
    }
    if (spec.rot) {
      const { times, values } = sample(spec.rot, def.duration, fps);
      const out = [];
      for (const [x, y, z] of values) {
        q.setFromEuler(e.set(x * D2R, y * D2R, z * D2R, 'XYZ'));
        out.push(q.x, q.y, q.z, q.w);
      }
      tracks.push(new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, out));
    }
    if (spec.pos) {
      const { times, values } = sample(spec.pos, def.duration, fps);
      const rest = bone.userData.restPosition ?? (bone.userData.restPosition = bone.position.clone());
      const out = [];
      for (const [x, y, z] of values) out.push(rest.x + x, rest.y + y, rest.z + z);
      tracks.push(new THREE.VectorKeyframeTrack(`${boneName}.position`, times, out));
    }
  }
  return new THREE.AnimationClip(def.name, def.duration, tracks);
}
