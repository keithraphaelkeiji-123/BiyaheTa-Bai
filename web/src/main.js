import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildClip } from './clip.js';
import animations from './animations/index.js';

// Every .glb that Blender exports into src/models is picked up automatically.
const models = import.meta.glob('./models/*.glb', { query: '?url', import: 'default', eager: true });
const modelList = Object.entries(models)
  .map(([path, url]) => ({ name: path.split('/').pop().replace('.glb', ''), url }))
  .sort((a, b) => (a.name === 'blocky' ? -1 : a.name.localeCompare(b.name)));

const canvas = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 200);
camera.position.set(7, 5.5, 13);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 2.6, 0);
controls.enableDamping = true;
controls.minDistance = 5;
controls.maxDistance = 40;
controls.maxPolarAngle = Math.PI * 0.49;

// Lights: warm key from upper-front-left, cool sky fill
scene.add(new THREE.HemisphereLight(0xdff1ff, 0x5a7a4a, 1.6));
const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
sun.position.set(-6, 12, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 10, bottom: -4, near: 1, far: 40 });
sun.shadow.bias = -0.0005;
scene.add(sun);

// Baseplate with studs
function studTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#4fae4a';
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#3f9a3b';
  g.beginPath(); g.arc(66, 68, 34, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#5cc057';
  g.beginPath(); g.arc(62, 62, 34, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#3f9a3b'; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(24, 24);
  t.anisotropy = 8;
  return t;
}
const plate = new THREE.Mesh(
  new THREE.CylinderGeometry(12, 12, 0.4, 64),
  [new THREE.MeshStandardMaterial({ color: 0x3f9a3b, roughness: 0.8 }),
   new THREE.MeshStandardMaterial({ map: studTexture(), roughness: 0.7 }),
   new THREE.MeshStandardMaterial({ color: 0x3f9a3b })]
);
plate.position.y = -0.2;
plate.receiveShadow = true;
scene.add(plate);

// ---------- character + animation ----------
const loader = new GLTFLoader();
const clock = new THREE.Clock();
let character = null;
let mixer = null;
let actions = {};
let current = null;
let speed = 1;
let paused = false;

function loadCharacter(url) {
  return new Promise((resolve, reject) => loader.load(url, gltf => {
    if (character) scene.remove(character);
    character = gltf.scene;
    character.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(character);
    mixer = new THREE.AnimationMixer(character);
    actions = {};
    for (const def of animations) {
      const action = mixer.clipAction(buildClip(def, character));
      if (!def.loop) { action.setLoop(THREE.LoopOnce); action.clampWhenFinished = true; }
      actions[def.name] = action;
    }
    const prev = current;
    current = null;
    play(prev ?? animations[0].name, { fade: 0 });
    resolve(character);
  }, undefined, reject));
}

function play(name, { fade = 0.25 } = {}) {
  const next = actions[name];
  if (!next) return;
  const prev = current && current !== name ? actions[current] : null;
  if (!prev || fade === 0) {
    mixer.stopAllAction();
    next.reset().play();
  } else {
    next.reset().setEffectiveWeight(1).fadeIn(fade).play();
    prev.fadeOut(fade);
  }
  current = name;
  document.getElementById('nowname').textContent = name;
  for (const b of document.querySelectorAll('#moves button')) b.setAttribute('aria-pressed', String(b.dataset.name === name));
  if (location.hash.slice(1) !== name) history.replaceState(null, '', '#' + name);
}

// ---------- UI ----------
const movesEl = document.getElementById('moves');
movesEl.innerHTML = animations.map((a, i) =>
  `<button type="button" data-name="${a.name}" aria-pressed="false">${a.name}<kbd>${i + 1}</kbd></button>`).join('');
movesEl.addEventListener('click', e => { const b = e.target.closest('button'); if (b) play(b.dataset.name); });
addEventListener('keydown', e => {
  const i = Number(e.key) - 1;
  if (animations[i]) play(animations[i].name);
  if (e.key === ' ') { e.preventDefault(); togglePause(); }
});
addEventListener('hashchange', () => play(location.hash.slice(1)));

const pauseBtn = document.getElementById('pause');
function togglePause() { paused = !paused; pauseBtn.textContent = paused ? 'Play' : 'Pause'; }
pauseBtn.addEventListener('click', togglePause);
const speedEl = document.getElementById('speed');
speedEl.addEventListener('input', () => {
  speed = Number(speedEl.value);
  document.getElementById('speedv').textContent = speed.toFixed(2) + '×';
});

const charSel = document.getElementById('charsel');
if (modelList.length > 1) {
  document.getElementById('charwrap').hidden = false;
  charSel.innerHTML = modelList.map(m => `<option value="${m.url}">${m.name}</option>`).join('');
  charSel.addEventListener('change', () => loadCharacter(charSel.value));
}

// ---------- render loop ----------
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // keep the whole character in frame on tall phone screens
  camera.fov = camera.aspect < 0.8 ? 50 : 35;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas);
resize();

let manual = false; // the recorder drives time itself
renderer.setAnimationLoop(() => {
  const dt = clock.getDelta();
  if (!manual && mixer && !paused) mixer.update(dt * speed);
  controls.update();
  renderer.render(scene, camera);
});

// Small API used by scripts/record.mjs to render exact frames into a video.
const initial = location.hash.slice(1);
window.player = {
  animations: animations.map(a => ({ name: a.name, duration: a.duration })),
  ready: loadCharacter(modelList[0].url).then(() => { if (actions[initial]) play(initial, { fade: 0 }); }),
  play: name => play(name, { fade: 0 }),
  renderAt(t) {
    manual = true;
    mixer.setTime(t);
    controls.update();
    renderer.render(scene, camera);
  },
  hideUI() { for (const el of document.querySelectorAll('.top,.bar')) el.hidden = true; },
};
