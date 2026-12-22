// LOST ISLAND: the castaway as a realistic 3D model (assets/castaway.glb).
// The model and its animations were made with Ara 3D Gen from MakeHuman data (CC0) and CMU motion capture
// (free to use, see assets/CASTAWAY-LICENSE.txt). It has a full skeleton (69 bones, with fingers), skin, eyes,
// teeth, hair and clothes. This file gives it the same controls as the code-built body in character.js, so the
// game does not need to know which one it is talking to.
import * as THREE from '../../vendor/three.module.js';
import { GLTFLoader } from '../../vendor/addons/GLTFLoader.js';

/** Reads the model file. Returns null if it cannot be loaded (the game then uses the code-built body). */
export async function loadCastawayModel(source) {
  try {
    let buf;
    if (source instanceof ArrayBuffer) buf = source;
    else {
      const res = await fetch(source);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      buf = await res.arrayBuffer();
    }
    return await new GLTFLoader().parseAsync(buf, '');
  } catch (e) {
    console.warn('castaway model not loaded, using the built-in body:', e && e.message);
    return null;
  }
}

// clip names in the model file
const CLIP = {
  idle: 'Idle', walk: 'Walk', run: 'Run', crouch: 'Crouch idle', jumpUp: 'Jump start', air: 'Jump (in air)', land: 'Jump land',
  swim: 'Swim forward (front crawl)', tread: 'Tread water', pick: 'Pick up (ground)', chop: 'Sword slash', hit: 'Hit reaction',
  down: 'Knockdown', getUp: 'Get up (from back)', sleep: 'Sleep', sit: 'Sit (passenger)'
};
const WALK_SPEED = 1.45, RUN_SPEED = 5.6;   // metres per second at which the clips' feet do not slide

export function createModelCharacter(gltf, opts = {}) {
  const root = new THREE.Group(); root.name = 'castaway';
  const model = gltf.scene;
  root.add(model);
  // ---------- looks: game-quality materials (version 1.3) ----------
  // skin with a soft reddish glow where light passes the edges (like light through skin), wet-looking eyes, cloth
  // with a soft fabric sheen, a thin rim of sky light around him so he stands out from the background, shadows from
  // trees falling on him, reflections of the sky (medium and high), and wet skin and clothes after swimming or rain.
  const rim = { value: new THREE.Color(0, 0, 0) };
  const looks = [];   // { m, kind, base: { color, roughness } }
  const upgrade = (m, kind) => {
    const p = new THREE.MeshPhysicalMaterial();
    THREE.MeshStandardMaterial.prototype.copy.call(p, m);
    p.defines = { STANDARD: '', PHYSICAL: '' };
    // the sky picture also lights him a little (the sky light already does most of it): keep it gentle
    p.envMapIntensity = { skin: 0.08, eyes: 0.35, cloth: 0.06, hair: 0.12 }[kind];   // a blue sky picture would turn skin grey
    // skin keeps its own finish (a shinier or sheen-lit skin looked pale and grey in tests); eyes get a small wet glint
    if (kind === 'eyes') { p.clearcoat = 0.6; p.clearcoatRoughness = 0.08; }
    else if (kind === 'cloth') { p.sheen = 0.15; p.sheenColor.copy(p.color).lerp(new THREE.Color(1, 1, 1), 0.4).multiplyScalar(0.25); p.sheenRoughness = 0.8; }
    else if (kind === 'hair') { p.sheen = 0.45; p.sheenColor.setRGB(0.32, 0.22, 0.15); p.sheenRoughness = 0.35; if (opts.msaa) p.alphaToCoverage = true; }
    if (kind !== 'eyes') p.onBeforeCompile = sh => {
      sh.uniforms.uRim = rim;
      sh.fragmentShader = 'uniform vec3 uRim;\n' + sh.fragmentShader.replace('#include <opaque_fragment>',
        'float rimF = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);\n  outgoingLight += uRim * rimF * rimF * rimF;\n  #include <opaque_fragment>');
    };
    looks.push({ m: p, kind, base: { color: p.color.clone(), roughness: p.roughness } });
    return p;
  };
  model.traverse(o => {
    if (o.isMesh) {
      o.castShadow = !!opts.shadows; o.receiveShadow = !!opts.shadows;   // tree shadows fall on him too
      o.frustumCulled = false;   // skinned meshes move away from their bind box
      // the 34 face-expression shapes are never used here: dropping them saves phones a lot of work every frame
      if (o.geometry && o.geometry.morphAttributes && Object.keys(o.geometry.morphAttributes).length) {
        o.geometry.morphAttributes = {}; o.morphTargetInfluences = undefined; o.morphTargetDictionary = undefined;
      }
      const fix = m => {
        if (!m || !m.isMeshStandardMaterial) return m;
        if (/hair|eyebrow|eyelash/i.test(m.name)) { m.alphaTest = Math.max(m.alphaTest || 0, 0.35); m.transparent = false; m.depthWrite = true; }
        m.envMapIntensity = 0.8;
        // the cloth weave in the clothes' bump maps is very strong close up: soften it
        if (m.normalMap && /shirt|shorts|pants|trousers/i.test(m.name)) m.normalScale.set(0.25, 0.25);
        const kind = /^skin$/i.test(m.name) ? 'skin' : /^eyes$/i.test(m.name) ? 'eyes' : /^hair$/i.test(m.name) ? 'hair' : /shirt|shorts|pants|trousers|fabric|tattered/i.test(m.name) ? 'cloth' : null;
        return kind && opts.physical !== false ? upgrade(m, kind) : m;
      };
      o.material = Array.isArray(o.material) ? o.material.map(fix) : fix(o.material);
    }
  });
  /** look = { rim: THREE.Color (sky light around him), wet: 0..1, env: a reflection map or null } */
  function setLook(look) {
    if (look.rim) rim.value.copy(look.rim);
    const w = look.wet || 0;
    for (const L of looks) {
      if (look.env !== undefined && L.m.envMap !== look.env) { L.m.envMap = look.env; L.m.needsUpdate = true; }
      if (L.kind === 'skin') L.m.roughness = L.base.roughness * (1 - 0.5 * w);
      else if (L.kind === 'cloth') { L.m.color.copy(L.base.color).multiplyScalar(1 - 0.32 * w); L.m.roughness = L.base.roughness * (1 - 0.45 * w); }
      else if (L.kind === 'hair') L.m.roughness = L.base.roughness * (1 - 0.4 * w);
    }
  }
  const bone = n => model.getObjectByName(n);
  const head = bone('Head'), hand = bone('RightHand'), hips = bone('Hips');
  const SIT = { thigh: 0.75, knee: 0.9, hips: 0.13 };   // knees up, hips just above the ground

  // ---------- animation ----------
  const mixer = new THREE.AnimationMixer(model);
  const clips = {};
  for (const [k, name] of Object.entries(CLIP)) {
    const c = gltf.animations.find(a => a.name === name);
    if (!c) continue;
    c.tracks = c.tracks.filter(t => !t.name.endsWith('.morphTargetInfluences'));   // the face shapes were dropped above
    clips[k] = c;
  }
  const act = {};
  for (const k of ['idle', 'walk', 'run', 'crouch', 'air', 'swim', 'tread', 'sleep', 'sit']) {
    if (!clips[k]) continue;
    act[k] = mixer.clipAction(clips[k]); act[k].play(); act[k].setEffectiveWeight(0);
  }
  // one-shot moves, played over the loops
  const once = {};
  for (const k of ['jumpUp', 'land', 'pick', 'chop', 'hit', 'down']) {
    if (!clips[k]) continue;
    const a = mixer.clipAction(clips[k]); a.setLoop(k === 'chop' ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true;
    once[k] = a;
  }
  const w = { idle: 1, walk: 0, run: 0, crouch: 0, air: 0, swim: 0, tread: 0, sleep: 0, sit: 0 };
  const st = { pickT: 0, chopT: 0, hurtT: 0, landT: 0, grounded: true, down: false };
  const ease = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));

  const fading = new Set();
  function playOnce(k, fade = 0.15, speed = 1) {
    const a = once[k]; if (!a) return;
    fading.delete(k);
    a.reset(); a.timeScale = speed; a.setEffectiveWeight(1); a.fadeIn(fade).play();
  }
  // fade a move out, also one that has already finished and is holding its last pose (fixed in 1.6.1: the
  // "passed out" pose used to stay mixed in after waking up, so he stood bent and low)
  function stopOnce(k, fade = 0.25) {
    const a = once[k];
    if (!a || !a.enabled || fading.has(k) || a.getEffectiveWeight() <= 0) return;
    fading.add(k); a.paused = false; a.fadeOut(fade);
  }

  /**
   * speed: horizontal m/s, mode: 'ground'|'swim', grounded, crouching, vy: vertical speed, resting, fishing,
   * sleeping (in bed), collapsed (passed out).
   */
  function animate(dt, s) {
    const moving = s.speed > 0.3, ground = s.mode === 'ground', swim = s.mode === 'swim';
    const lying = !!(s.sleeping || s.collapsed);
    const resting = !!s.resting && ground && !moving && !lying;
    // target weights of the looping clips
    const T = { idle: 0, walk: 0, run: 0, crouch: 0, air: 0, swim: 0, tread: 0, sleep: 0, sit: 0 };
    if (lying) T.sleep = 1;
    else if (swim) { if (s.speed > 0.5) T.swim = 1; else T.tread = 1; }
    else if (!s.grounded) T.air = 1;
    else if (resting && act.sit) T.sit = 1;
    else if (s.crouching || resting) T.crouch = 1;
    else if (moving) {
      const r = THREE.MathUtils.smoothstep(s.speed, 3.2, 5.0);
      T.run = r; T.walk = 1 - r;
    } else T.idle = 1;
    let sum = 0;
    for (const k in w) { w[k] = ease(w[k], T[k], k === 'air' || k === 'sleep' ? 9 : 7, dt); sum += w[k]; }
    for (const k in w) if (act[k]) act[k].setEffectiveWeight(w[k] / Math.max(1e-3, sum));
    // feet match the ground speed
    if (act.walk) act.walk.timeScale = THREE.MathUtils.clamp(s.speed / WALK_SPEED, 0.6, 2.6);
    if (act.run) act.run.timeScale = THREE.MathUtils.clamp(s.speed / RUN_SPEED, 0.75, 1.5);
    if (act.swim) act.swim.timeScale = THREE.MathUtils.clamp(s.speed / 1.6, 0.7, 1.6);
    if (act.crouch) act.crouch.timeScale = moving ? 1.4 : 1;


    // jumps and landings
    if (st.grounded && !s.grounded && ground && s.vy > 1) playOnce('jumpUp', 0.08, 1.4);
    if (!s.grounded) stopOnce('jumpUp', 0.3);
    st.grounded = s.grounded;
    if (st.landT > 0) { st.landT -= dt; if (st.landT <= 0) stopOnce('land', 0.25); }
    // moves started by the game
    if (st.pickT > 0) { st.pickT -= dt; if (st.pickT <= 0) stopOnce('pick', 0.3); }
    if (st.chopT > 0) { st.chopT -= dt; if (st.chopT <= 0) stopOnce('chop', 0.25); }
    if (st.hurtT > 0) { st.hurtT -= dt; if (st.hurtT <= 0) stopOnce('hit', 0.2); }
    if (moving || swim || lying) { stopOnce('pick', 0.2); }
    // passing out: fall down once, then lie still
    if (s.collapsed && !st.down) { st.down = true; playOnce('down', 0.2); }
    if (!s.collapsed && st.down) { st.down = false; stopOnce('down', 0.4); }

    mixer.update(dt);
    // swimming: the motion-capture clips float at their own depth, so the body is moved until the head rides
    // just above the water (the player's position is 0.34 m under the surface while swimming)
    let lift = 0;
    // sitting on the ground: the clip sits on a seat, so the knees are lifted and the body lowered onto the ground
    if (w.sit > 0.01 && hips) {
      for (const sd of ['Left', 'Right']) {
        const up = bone(sd + 'UpLeg'), low = bone(sd + 'Leg');
        if (up) up.rotateX(-SIT.thigh * w.sit);
        if (low) low.rotateX(SIT.knee * w.sit);
      }
      root.updateMatrixWorld(true);
      const hipsUp = hips.getWorldPosition(tmp).y - root.position.y - model.position.y;
      lift = (SIT.hips - hipsUp) * Math.min(1, w.sit * 1.2);
    }
    if (swim && head) {
      root.updateMatrixWorld(true);
      const headUp = head.getWorldPosition(tmp).y - root.position.y - model.position.y;
      lift = (s.speed > 0.5 ? 0.36 : 0.5) - headUp;
    }
    model.position.y = ease(model.position.y, lift, 5, dt);
    // first person: the head and the neck (with the hair, eyes and collar) shrink to nothing, so the camera can sit
    // where his eyes are and looking down never shows the inside of his neck. Where the head is gets measured first.
    const hide = neck || head;
    if (hide) {
      hide.scale.setScalar(1);
      if (head) { root.updateMatrixWorld(true); head.getWorldPosition(headAt); }
      hide.scale.setScalar(firstPerson ? 0.001 : 1);
    }
    // first person with a tool in hand (1.7): his right arm comes up so the hand and the tool show at the lower right of
    // the view, as in first-person games. Not while swimming, sitting, lying, or during a strike or a pick-up (those play)
    fpHold = firstPerson && !!api.toolId && !!heldMesh && ground && !lying && !resting && st.chopT <= 0 && st.pickT <= 0 && st.hurtT <= 0 && !!armBone;
    if (fpHold) {
      armBone.quaternion.setFromEuler(FP_ARM); foreBone.quaternion.setFromEuler(FP_FORE); hand.quaternion.setFromEuler(FP_HAND);
      for (const f of fingers) f.b.quaternion.copy(f.rest).multiply(CURL);   // a closed fist around the handle
      fingersCurled = true;
    } else if (fingersCurled) { for (const f of fingers) f.b.quaternion.copy(f.rest); fingersCurled = false; }
    // ...but his shadow keeps its head: an invisible stand-in that only casts a shadow
    if (shadowHead) {
      shadowHead.visible = firstPerson && !!head;
      if (shadowHead.visible) { root.updateMatrixWorld(true); shadowHead.position.copy(headAt); shadowHead.position.y += 0.1; root.worldToLocal(shadowHead.position); }
    }
  }
  let firstPerson = false, fpHold = false, heldMesh = null;
  const armBone = model.getObjectByName('RightArm'), foreBone = model.getObjectByName('RightForeArm');
  // found by a search in the game: these put his right hand about 25 cm right, 18 cm down and 41 cm in front of his eyes
  const FP_ARM = new THREE.Euler(0.74, -1.319, -0.82), FP_FORE = new THREE.Euler(0.001, -2.616, 0);
  const FP_HAND = new THREE.Euler(-0.23, -0.717, 0.326);   // palm turned in, thumb up (also found by a search)
  const CURL = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.95));
  const fingers = [];
  for (const n of ['Index', 'Middle', 'Ring', 'Pinky']) for (const j of [1, 2, 3]) { const fb = model.getObjectByName('RightHand' + n + j); if (fb) fingers.push({ b: fb, rest: fb.quaternion.clone() }); }
  let fingersCurled = false;
  // long tools slide forward in the hand, so you hold them near the back end and they do not poke past the camera
  const FP_SLIDE = { spear: 0.4, rod: -0.05, stick: 0.5, torch: -0.2, axe: 0.18, knife: 0 };
  const GRIP_AT = new THREE.Vector3(0, 0.085, 0.03), vSlide = new THREE.Vector3();
  // which way each tool points on screen (camera space: x right, y up, -z ahead): long tools forward and a little down
  // to the right, so they never block the middle of the view; the torch and the axe held up
  const FP_DIR = { spear: [-0.25, 0.2, -1], rod: [0.35, 0.55, -1], stick: [-0.2, 0.2, -1], torch: [0.1, 0.8, -0.6], axe: [0.15, 0.8, -0.6], knife: [0.1, 0.5, -1] };
  // each tool model's own pointing axis (most point down their -Y; the torch is built flipped; the rod is pre-tilted)
  const FP_AXIS = { torch: new THREE.Vector3(0, 1, 0), rod: new THREE.Vector3(0, -0.342, 0.94).normalize() };
  const qHand = new THREE.Quaternion(), qWant = new THREE.Quaternion(), vDir = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);
  /** first person: turn the tool in his grip so it points the right way on screen (called after the camera moved) */
  function aimTool(camera) {
    if (!fpHold) { grip.rotation.set(Math.PI, 0, 0); grip.position.copy(GRIP_AT); return; }
    const d = FP_DIR[api.toolId] || FP_DIR.stick;
    vDir.set(d[0], d[1], d[2]).normalize();
    const axis = FP_AXIS[api.toolId] || DOWN;
    qWant.setFromUnitVectors(axis, vDir).premultiply(camera.quaternion);
    root.updateMatrixWorld(true);
    hand.getWorldQuaternion(qHand);
    grip.quaternion.copy(qHand.invert().multiply(qWant));
    vSlide.copy(axis).applyQuaternion(grip.quaternion).multiplyScalar(FP_SLIDE[api.toolId] ?? 0.3);
    grip.position.copy(GRIP_AT).add(vSlide);
  }
  const fwd = new THREE.Vector3(), headAt = new THREE.Vector3();
  const neck = model.getObjectByName('Neck');
  const shadowHead = opts.shadows ? new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })) : null;
  if (shadowHead) { shadowHead.scale.set(1, 1.2, 1.05); shadowHead.castShadow = true; shadowHead.visible = false; shadowHead.frustumCulled = false; root.add(shadowHead); }
  /** where his eyes are: a little above and in front of the head bone, facing yaw (measured before the head is hidden) */
  function eye(out, yaw) {
    if (!head) return false;
    out.copy(headAt);
    fwd.set(Math.sin(yaw), 0, Math.cos(yaw));
    out.addScaledVector(fwd, 0.07); out.y += 0.08;
    return true;
  }
  const tmp = new THREE.Vector3();

  // tool in the right hand: the hand bone's +Y runs along the fingers, the tool models point down the arm (-Y)
  const grip = new THREE.Group(); grip.name = 'grip';
  if (hand) {
    hand.add(grip);
    grip.position.set(0, 0.085, 0.03);   // in the palm, metres in the bone's frame
    grip.rotation.set(Math.PI, 0, 0);
    const s = 1 / Math.max(1e-6, hand.getWorldScale(new THREE.Vector3()).x);
    grip.scale.setScalar(s);   // undo any scale on the skeleton so tools keep their size
  }

  const api = {
    aimTool, toolId: null, FP_DIR, FP_SLIDE,   // (tests and tuning)
    setLook, eye,
    setFirstPerson(on) { firstPerson = !!on; },
    root,
    head,
    realistic: true,
    animate,
    reach() { st.pickT = 0.9; playOnce('pick', 0.15, 1.7); },
    kneel(t = 1) { st.pickT = Math.max(0.6, t); playOnce('pick', 0.2, 1.3); },
    hurt() { st.hurtT = 0.5; playOnce('hit', 0.08, 1.3); },
    chop(t = 1.3) { st.chopT = t; playOnce('chop', 0.12, 1.25); },
    toolTip(out) { const t = grip.getObjectByName('tip'); if (!t) return false; t.getWorldPosition(out); return true; },
    hold(mesh) {
      while (grip.children.length) grip.remove(grip.children[0]);
      if (mesh) grip.add(mesh);
      heldMesh = mesh || null;
    },
    landed(strength) { if (strength > 0.25) { st.landT = 0.45; playOnce('land', 0.06, 1.5); } }
  };
  return api;
}
