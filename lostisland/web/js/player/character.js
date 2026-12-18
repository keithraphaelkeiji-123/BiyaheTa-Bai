// LOST ISLAND: the castaway. A smooth, skinned body (built in body-mesh.js, no external model needed) animated in code:
// idle breathing, walk, run, crouch, jump, fall, landing, swimming and reaching down to pick things up.
// Animation states blend smoothly into each other.
import { buildBody } from './body-mesh.js';

export function createCharacter(opts = {}) {
  // one smooth skinned body on a real skeleton (see body-mesh.js); the animation below poses its bones
  const { root, body, hips, spine, chest, neck, head, arms, legs } = buildBody({ cell: opts.cell });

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
    body.position.y -= st.sit * 0.78 + st.kneel * 0.38;   // sitting on the ground, knees up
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
      hip = hip * (1 - st.sit) + st.sit * 1.9 * (1 - w);
      knee = knee * (1 - st.sit) + st.sit * 0.85 * (1 - w);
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
      sh = sh * (1 - st.sit) - st.sit * 1.05; el = el * (1 - st.sit) - st.sit * 0.25;   // arms around the knees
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
