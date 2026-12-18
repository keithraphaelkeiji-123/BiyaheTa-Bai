// LOST ISLAND: the castaway. A jointed stylised body (no external model needed) animated in code:
// idle breathing, walk, run, crouch, jump, fall, landing, swimming and reaching down to pick things up.
// Animation states blend smoothly into each other.
import * as THREE from '../../vendor/three.module.js';

function capsule(r, len, mat, segs = 10) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, segs), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function joint(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }

export function createCharacter() {
  const skin = new THREE.MeshStandardMaterial({ color: 0xc68c62, roughness: 0.7 });
  const shirt = new THREE.MeshStandardMaterial({ color: 0xe9e2d2, roughness: 0.9 });
  const shorts = new THREE.MeshStandardMaterial({ color: 0x7d6a4c, roughness: 0.95 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.8 });
  const belt = new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.7 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x18120e, roughness: 0.5 });

  const root = new THREE.Group();          // stands on the ground, turned to the facing direction
  const body = joint(root, 0, 0, 0);       // tilts for running and swimming
  const hips = joint(body, 0, 0.93, 0);
  const pelvis = capsule(0.17, 0.1, shorts); pelvis.rotation.z = Math.PI / 2; pelvis.scale.set(1, 1, 0.8); hips.add(pelvis);
  const beltM = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.06, 14), belt); beltM.position.y = 0.1; beltM.scale.z = 0.75; hips.add(beltM);

  const spine = joint(hips, 0, 0.1, 0);
  const chest = joint(spine, 0, 0.22, 0);
  const torso = capsule(0.19, 0.3, shirt, 12); torso.scale.set(1.05, 1, 0.7); torso.position.y = 0.02; chest.add(torso);
  // torn shirt hem
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.215, 0.12, 14, 1, true), shirt); hem.position.y = -0.2; hem.scale.z = 0.72; hem.castShadow = true; chest.add(hem);

  const neck = joint(chest, 0, 0.28, 0);
  const neckM = capsule(0.055, 0.08, skin); neckM.position.y = 0.04; neck.add(neckM);
  const head = joint(neck, 0, 0.14, 0.01);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 16), skin); skull.scale.set(0.95, 1.08, 1); skull.castShadow = true; head.add(skull);
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), skin); jaw.position.set(0, -0.055, 0.02); jaw.scale.set(1, 0.8, 1); head.add(jaw);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.123, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat); hair.position.y = 0.012; hair.rotation.x = -0.25; hair.scale.set(0.98, 1.08, 1.06); head.add(hair);
  const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), hairMat); fringe.position.set(0.04, 0.08, 0.09); fringe.scale.set(1.4, 0.5, 0.7); head.add(fringe);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), dark); eye.position.set(s * 0.04, 0.012, 0.104); head.add(eye);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.008, 0.01), hairMat); brow.position.set(s * 0.04, 0.035, 0.108); head.add(brow);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), skin); ear.position.set(s * 0.112, 0, 0); ear.scale.set(0.5, 1, 0.8); head.add(ear);
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.04, 6), skin); nose.position.set(0, -0.005, 0.118); nose.rotation.x = Math.PI / 2; head.add(nose);
  // stubble
  const beard = new THREE.Mesh(new THREE.SphereGeometry(0.092, 14, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.4), new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 1, transparent: true, opacity: 0.55 }));
  beard.position.set(0, -0.05, 0.022); head.add(beard);

  const arms = {}, legs = {};
  for (const s of [-1, 1]) {
    const shoulder = joint(chest, s * 0.235, 0.16, 0);
    const sleeve = capsule(0.068, 0.1, shirt); sleeve.position.y = -0.06; shoulder.add(sleeve);
    const upper = capsule(0.052, 0.2, skin); upper.position.y = -0.14; shoulder.add(upper);
    const elbow = joint(shoulder, 0, -0.28, 0);
    const fore = capsule(0.045, 0.2, skin); fore.position.y = -0.12; elbow.add(fore);
    const handM = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), skin); handM.position.y = -0.27; handM.scale.set(0.8, 1.15, 0.55); handM.castShadow = true; elbow.add(handM);
    const hand = joint(elbow, 0, -0.28, 0.02);   // where a tool is held
    arms[s] = { shoulder, elbow, hand };

    const hipJ = joint(hips, s * 0.1, -0.02, 0);
    const thigh = capsule(0.088, 0.22, shorts); thigh.position.y = -0.16; hipJ.add(thigh);
    const kneeM = new THREE.Mesh(new THREE.SphereGeometry(0.066, 10, 8), skin); kneeM.position.y = -0.4; kneeM.castShadow = true; hipJ.add(kneeM);
    const knee = joint(hipJ, 0, -0.4, 0);
    const shin = capsule(0.062, 0.3, skin); shin.position.y = -0.2; knee.add(shin);
    const ankle = joint(knee, 0, -0.43, 0);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.24), skin); foot.position.set(0, -0.03, 0.05); foot.castShadow = true; ankle.add(foot);
    legs[s] = { hip: hipJ, knee, ankle };
  }

  // ---------- animation ----------
  const st = { walk: 0, run: 0, crouch: 0, air: 0, swim: 0, phase: 0, land: 0, reach: 0, reachT: 0, t: 0, vy: 0, sit: 0, kneel: 0, kneelT: 0, hurt: 0, chopT: 0, chop: 0, fish: 0 };
  const ease = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));

  /**
   * speed: horizontal m/s, mode: 'ground'|'swim', grounded, crouching, vy: vertical speed.
   * Returns nothing; poses the body.
   */
  function animate(dt, s) {
    st.t += dt;
    const moving = s.speed > 0.3;
    st.walk = ease(st.walk, s.mode === 'ground' && s.grounded && moving ? 1 : 0, 10, dt);
    st.run = ease(st.run, s.mode === 'ground' && s.speed > 5.2 ? 1 : 0, 6, dt);
    st.crouch = ease(st.crouch, s.crouching && s.mode === 'ground' ? 1 : 0, 10, dt);
    st.air = ease(st.air, s.mode === 'ground' && !s.grounded ? 1 : 0, 12, dt);
    st.swim = ease(st.swim, s.mode === 'swim' ? 1 : 0, 5, dt);
    st.land = Math.max(0, st.land - dt * 3.5);
    st.vy = s.vy;
    if (st.reachT > 0) { st.reachT = Math.max(0, st.reachT - dt); }
    st.reach = ease(st.reach, st.reachT > 0.25 ? 1 : 0, 14, dt);
    st.sit = ease(st.sit, s.resting && s.mode === 'ground' && !moving ? 1 : 0, 6, dt);
    if (st.kneelT > 0) st.kneelT = Math.max(0, st.kneelT - dt);
    st.kneel = ease(st.kneel, st.kneelT > 0.2 ? 1 : 0, 10, dt);
    st.hurt = Math.max(0, st.hurt - dt * 4);
    if (st.chopT > 0) st.chopT = Math.max(0, st.chopT - dt);
    st.chop = ease(st.chop, st.chopT > 0 ? 1 : 0, 12, dt);
    st.fish = ease(st.fish, s.fishing ? 1 : 0, 6, dt);
    // stride phase follows distance travelled
    const stride = 1.35 + st.run * 0.9;
    st.phase += (s.mode === 'swim' ? Math.max(0.6, s.speed) * 0.9 : s.speed / stride * Math.PI) * dt;

    const P = st.phase, w = st.walk * (1 - st.swim), run = st.run;
    const legAmp = 0.5 + run * 0.35, armAmp = 0.35 + run * 0.55;
    const breathe = Math.sin(st.t * 1.8) * 0.012;

    // body: forward lean when running, flat when swimming, dip on landing and crouching
    body.rotation.x = run * 0.22 * w + st.swim * 1.35 + st.reach * 0.0;
    body.position.y = -st.crouch * 0.3 - st.land * 0.18 + Math.abs(Math.sin(P)) * 0.045 * w * (1 + run);
    body.position.z = -st.swim * 0.85;   // lying flat in the water, centred on the player
    // sitting (resting) and kneeling (drinking, gathering low plants)
    body.position.y -= st.sit * 0.5 + st.kneel * 0.38;
    body.rotation.x -= st.sit * 0.1 - st.hurt * 0.15;
    hips.rotation.y = Math.sin(P) * 0.12 * w;
    spine.rotation.x = st.reach * 0.95 + st.crouch * 0.25 + breathe + st.kneel * 0.7 - st.sit * 0.1;
    spine.rotation.y = -Math.sin(P) * 0.18 * w;
    chest.scale.setScalar(1 + breathe * 0.6);
    neck.rotation.x = -st.reach * 0.5 - st.swim * 0.9 - run * 0.15 * w;

    for (const sd of [-1, 1]) {
      const ph = P + (sd === 1 ? 0 : Math.PI);
      const L = legs[sd], A = arms[sd];
      // legs
      let hip = Math.sin(ph) * legAmp * w;
      let knee = Math.max(0, Math.sin(ph + 1.3)) * (0.7 + run * 0.6) * w;
      hip += -st.crouch * 0.9 - st.air * 0.6 - st.land * 0.6 - st.reach * 0.5;
      knee += st.crouch * 1.6 + st.air * 1.1 + st.land * 1.0 + st.reach * 0.9;
      hip = hip * (1 - st.sit) + st.sit * 1.45 * (1 - w);
      knee = knee * (1 - st.sit) + st.sit * 1.35 * (1 - w);
      hip = hip * (1 - st.kneel) + st.kneel * (sd === 1 ? 1.2 : -0.1);
      knee = knee * (1 - st.kneel) + st.kneel * (sd === 1 ? 1.25 : 1.9);
      // swimming: flutter kick
      hip = hip * (1 - st.swim) + Math.sin(st.t * 7 + (sd === 1 ? 0 : Math.PI)) * 0.3 * st.swim;
      knee = knee * (1 - st.swim) + (0.25 + Math.sin(st.t * 7 + (sd === 1 ? 0.6 : 3.7)) * 0.2) * st.swim;
      L.hip.rotation.x = -hip; L.knee.rotation.x = knee; L.ankle.rotation.x = -knee * 0.35 + st.swim * 0.6;
      L.hip.rotation.z = sd * (0.03 + st.air * 0.08);
      // arms
      let sh = -Math.sin(ph) * armAmp * w - 0.05, el = -(0.25 + run * 0.9) * (0.3 + w * 0.7) - 0.12 * (1 - w);
      let side = sd * (0.14 + st.air * 0.5);
      if (st.air > 0.01) sh = sh * (1 - st.air) + (st.vy > 0 ? -2.2 : -0.9) * st.air;   // arms up on the jump, out on the fall
      // idle arm sway
      sh += Math.sin(st.t * 1.8 + sd) * 0.03 * (1 - w);
      // swimming: front crawl
      const stroke = st.t * 3.2 + (sd === 1 ? 0 : Math.PI);
      sh = sh * (1 - st.swim) + (-Math.PI + (stroke % (Math.PI * 2)) * 1.0) * st.swim;
      el = el * (1 - st.swim) - 0.25 * st.swim;
      side = side * (1 - st.swim) + sd * 0.2 * st.swim;
      // reaching down to pick something up (right arm)
      if (sd === -1) { sh = sh * (1 - st.reach) - 1.1 * st.reach; el = el * (1 - st.reach) - 0.2 * st.reach; }
      // swinging the axe: right arm up high, then down to the side of the tree, again and again
      if (sd === -1 && st.chop > 0.01) {
        const sw = (Math.sin(st.chopT * 10.5) + 1) / 2;
        sh = sh * (1 - st.chop) + (-2.6 + sw * 1.9) * st.chop; el = el * (1 - st.chop) + (-0.9 + sw * 0.7) * st.chop;
      }
      // fishing: the rod held out in front
      if (sd === -1) { sh = sh * (1 - st.fish) - 0.95 * st.fish; el = el * (1 - st.fish) - 0.35 * st.fish; }
      sh = sh * (1 - st.kneel) + st.kneel * (-0.9 + Math.sin(st.t * 9) * 0.12);
      el = el * (1 - st.kneel) - st.kneel * 0.6;
      // sitting: hands resting on the knees
      sh = sh * (1 - st.sit) - st.sit * 0.75; el = el * (1 - st.sit) - st.sit * 0.35;
      A.shoulder.rotation.x = sh; A.shoulder.rotation.z = side; A.elbow.rotation.x = el;
    }
  }

  return {
    root,
    head,
    animate,
    /** plays the "reach down" move (picking something up) */
    reach() { st.reachT = 0.7; },
    /** kneel down for `t` seconds (drinking, gathering from low plants) */
    kneel(t = 1) { st.kneelT = t; },
    hurt() { st.hurt = 1; },
    /** swings the axe for `t` seconds */
    chop(t = 1.3) { st.chopT = t; },
    /** world position of the held tool's tip (the fishing rod), written into `out`; false if there is none */
    toolTip(out) { const t = arms[-1].hand.getObjectByName('tip'); if (!t) return false; t.getWorldPosition(out); return true; },
    /** puts a tool model in the right hand (null = empty hand) */
    hold(mesh) {
      const h = arms[-1].hand;
      while (h.children.length) h.remove(h.children[0]);
      if (mesh) h.add(mesh);   // tool models point along the arm (down when the arm hangs)
    },
    landed(strength) { st.land = Math.min(1, strength); }
  };
}
