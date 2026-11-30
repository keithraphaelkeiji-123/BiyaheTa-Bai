// "you can only use your POWER once": 4-second sample short.
// Beat 1 (0 to 1.1s)  Kai looks down at his hand, worried.
// Beat 2 (1.1 to 1.85s) he braces, power builds, the body trembles.
// Beat 3 (1.85s)    ignition: face flips to a grin, fire aura bursts, shockwave, camera punch-in.
// Beat 4 (to 4s)    he lifts off the ground wrapped in flames as the camera orbits low.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildClip } from '../../../src/clip.js';
import { createAura, PALETTES } from '../aura.js';
import { AURA_LAYER } from '../auraOutline.js';
import { createCaptions } from '../captions.js';
import { key, spline, wobble, range, easeOut } from '../timeline.js';
import kaiUrl from '../../../src/models/kai.glb?url';
import playgroundUrl from '../../../src/scenes/playground.glb?url';
import faceWorried from '../../../src/models/faces/face_worried.jpg?url';
import faceGrin from '../../../src/models/faces/face_grin.jpg?url';

const IGN = 1.85;           // ignition time
const DURATION = 4.0;

const jit = (t, s) => Math.sin(t * 61 + s) * 0.6 + Math.sin(t * 97 + s * 2.3) * 0.4;
const trem = t => (t < IGN ? range(t, 1.2, IGN) : 0);

function characterClip(model) {
  const tremble = (t, a, s) => trem(t) * a * jit(t, s);
  const add = (v, d) => v.map((x, i) => x + d[i]);
  return buildClip({
    name: 'power',
    duration: DURATION,
    fps: 60,
    bones: {
      Root: {
        pos: t => [0, t < IGN ? 0 : 1.05 * easeOut((t - IGN) / 2.2) + 0.06 * Math.sin((t - IGN) * 4.2) * range(t, IGN + 0.3, IGN + 0.8), 0],
      },
      Torso: {
        rot: t => add(key(t, [[0, [2, -6, 0]], [1.05, [3, -5, 0]], [1.45, [10, 0, 0]], [IGN, [12, 0, 0]],
          [IGN + 0.16, [-7, 0, 0], easeOut], [DURATION, [-4, 5, 0]]]), [1.2 * Math.sin(t * 2.6), 0, tremble(t, 1.6, 1)]),
      },
      Head: {
        rot: t => add(key(t, [[0, [18, -16, 0]], [0.9, [20, -13, 0]], [1.35, [-3, 0, 0]], [IGN, [2, 0, 0]],
          [IGN + 0.18, [-13, 0, 0], easeOut], [DURATION, [-9, 9, -2]]]), [tremble(t, 2.5, 2), tremble(t, 2, 3), 0]),
      },
      RightArm: {
        rot: t => add(key(t, [[0, [-74, 0, 14]], [1.05, [-78, 0, 12]], [1.42, [12, 0, -20]], [IGN, [14, 0, -23]],
          [IGN + 0.16, [-14, 0, -42], easeOut], [DURATION, [-8, 0, -36]]]), [tremble(t, 5, 4), 0, tremble(t, 3, 5)]),
      },
      LeftArm: {
        rot: t => add(key(t, [[0, [4, 0, 5]], [1.05, [5, 0, 6]], [1.42, [12, 0, 20]], [IGN, [14, 0, 23]],
          [IGN + 0.16, [-14, 0, 42], easeOut], [DURATION, [-8, 0, 36]]]), [tremble(t, 5, 6), 0, tremble(t, 3, 7)]),
      },
      LeftLeg: { rot: t => key(t, [[0, [0, 0, 1]], [IGN, [0, 0, 3]], [IGN + 0.5, [9, 0, 6], easeOut], [DURATION, [12, 0, 7]]]) },
      RightLeg: { rot: t => key(t, [[0, [0, 0, -1]], [IGN, [0, 0, -3]], [IGN + 0.5, [-7, 0, -6], easeOut], [DURATION, [-4, 0, -7]]]) },
    },
  }, model);
}

function loadTex(loader, url) {
  return new Promise(res => loader.load(url, tx => { tx.flipY = false; tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; res(tx); }));
}

export default {
  name: 'power',
  duration: DURATION,
  fps: 30,
  stage: { sunDir: new THREE.Vector3(0.62, 0.72, 0.5) },

  async setup(stage, { captionsEl }) {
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
    const faces = { worried: await loadTex(tl, faceWorried), grin: await loadTex(tl, faceGrin) };

    const mixer = new THREE.AnimationMixer(character);
    const action = mixer.clipAction(characterClip(character));
    action.setLoop(THREE.LoopOnce);
    action.clampWhenFinished = true;
    action.play();

    const aura = createAura(character, { palette: PALETTES.fire, noise: stage.noise });
    stage.outline.setPalette(PALETTES.fire);
    scene.add(aura.group);
    stage.hideForDepth.push(...aura.depthHidden);

    const captions = createCaptions(captionsEl, [
      [['you', 0.12], ['can', 0.36], ['only', 0.6], ['use', 0.95]],
      [['your', 1.4], ['POWER', 1.82], ['once', 2.75]],
    ]);

    const head = character.getObjectByName('Head');
    const headPos = new THREE.Vector3();

    return function update(t) {
      t = Math.min(t, DURATION - 1e-4);
      mixer.setTime(t);
      faceMat.map = t < IGN - 0.03 ? faces.worried : faces.grin;

      // camera: slow push-in, punch at ignition, low orbit while he rises
      const pos = spline(t, [[0, [2.2, 2.4, 12.6]], [IGN, [1.3, 2.5, 10.6]], [2.6, [0.2, 2.3, 9.6]], [DURATION, [-2.4, 2.0, 9.0]]]);
      const tgt = spline(t, [[0, [0, 2.9, 0]], [IGN, [0, 3.0, 0]], [2.6, [0, 3.4, 0]], [DURATION, [0, 3.8, 0]]]);
      const shake = (t > IGN ? 0.17 * Math.exp(-(t - IGN) * 3.2) : 0) + trem(t) * 0.03;
      const hand = 0.045;
      const off = new THREE.Vector3(wobble(t, 1, 9) * shake + wobble(t, 4, 0.5) * hand, wobble(t, 2, 9) * shake + wobble(t, 5, 0.45) * hand, 0);
      camera.position.copy(pos).add(off);
      camera.lookAt(tgt.add(off.multiplyScalar(0.6)));
      camera.fov = key(t, [[0, 52], [IGN, 51], [IGN + 0.22, 45, easeOut], [DURATION, 44]]);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();

      // aura + ignition burst
      const amount = t < IGN - 0.04 ? 0.12 * trem(t) : key(t, [[IGN - 0.04, 0.15], [IGN + 0.12, 1.15, easeOut], [IGN + 0.7, 0.8], [DURATION, 0.85]]);
      aura.update(t, amount, camera, { ignite: range(t, IGN, IGN + 0.55) });
      stage.outline.amount = amount;
      stage.outline.time = t;
      const burst = t > IGN ? Math.exp(-(t - IGN) * 7) : 0;
      stage.grade.uniforms.flash.value = 0.12 * burst;
      stage.bloom.strength = 0.4 + 0.45 * burst + 0.1 * Math.min(1, amount);

      // focus on the face
      head.getWorldPosition(headPos);
      stage.bokeh.uniforms.focus.value = camera.position.distanceTo(headPos);

      captions.update(t);
    };
  },
};
