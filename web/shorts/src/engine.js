// Rendering stage for vertical shorts: sky + image-based light, sun shadows,
// depth of field, bloom and a color grade tuned toward the Roblox "Future" lighting look.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { AuraOutlinePass } from './auraOutline.js';
import { noiseTexture } from './aura.js';

const NOISE_GLSL = /* glsl */`
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 6; i++){ v += a*vnoise(p); p = p*2.03 + 7.1; a *= 0.5; } return v; }
`;

export function makeSky(sunDir) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      zenith: { value: new THREE.Color(0.09, 0.30, 0.86) },
      horizon: { value: new THREE.Color(0.62, 0.80, 0.97) },
      ground: { value: new THREE.Color(0.42, 0.40, 0.36) },
      sunDir: { value: sunDir.clone().normalize() },
      cloudShift: { value: 0 },
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`
      varying vec3 vDir;
      uniform vec3 zenith, horizon, ground, sunDir; uniform float cloudShift;
      ${NOISE_GLSL}
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(horizon, zenith, pow(clamp(h, 0.0, 1.0), 0.5));
        if (h < 0.0) col = mix(horizon, ground, clamp(-h * 5.0, 0.0, 1.0));
        float s = max(dot(d, sunDir), 0.0);
        col += vec3(1.0, 0.92, 0.75) * (pow(s, 900.0) * 30.0 + pow(s, 10.0) * 0.35);
        if (h > 0.0) {
          vec2 uv = d.xz / (h + 0.12) * 1.1 + vec2(cloudShift, 0.0);
          float c = fbm(uv * 0.9);
          float cover = smoothstep(0.52, 0.78, c) * smoothstep(0.0, 0.18, h);
          float lit = fbm(uv * 0.9 + sunDir.xz * 0.08);
          vec3 cc = mix(vec3(0.70, 0.76, 0.88), vec3(1.25, 1.22, 1.18), clamp((c - lit) * 4.0 + 0.6, 0.0, 1.0));
          col = mix(col, cc, cover);
        }
        gl_FragColor = vec4(col * 1.05, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    saturation: { value: 1.14 },
    contrast: { value: 1.07 },
    vignette: { value: 0.28 },
    grain: { value: 0.025 },
    seed: { value: 0 },
    warm: { value: new THREE.Vector3(1.03, 1.0, 0.96) },
    flash: { value: 0 },
    flashColor: { value: new THREE.Color(1.0, 0.75, 0.45) },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float saturation, contrast, vignette, grain, seed, flash; uniform vec3 warm, flashColor;
    varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + seed) * 43758.5453); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb * warm;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, saturation);
      c = max((c - 0.18) * contrast + 0.18, 0.0);
      vec2 d = (vUv - 0.5) * vec2(0.5625, 1.0);
      c *= 1.0 - vignette * smoothstep(0.25, 0.75, length(d) * 1.3);
      c += flash * flashColor;
      c *= 1.0 + (h(vUv * 1000.0) - 0.5) * grain;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

export function createStage(canvas, W, H, { sunDir = new THREE.Vector3(0.55, 0.75, 0.45) } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 2000);

  const sky = makeSky(sunDir);
  scene.add(sky);
  scene.fog = new THREE.Fog(new THREE.Color(0.66, 0.80, 0.94), 80, 520);

  // Image-based lighting from the same sky (soft blue fill, warm bounce from the ground)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(makeSky(sunDir));
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  scene.environmentIntensity = 0.55;

  const sun = new THREE.DirectionalLight(new THREE.Color(1.0, 0.94, 0.84), 3.4);
  sun.position.copy(sunDir).multiplyScalar(40);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 120 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(new THREE.Color(0.75, 0.86, 1.0), new THREE.Color(0.55, 0.5, 0.42), 0.45));

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType }));
  composer.setPixelRatio(1);
  composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, camera));

  const bokeh = new BokehPass(scene, camera, { focus: 8, aperture: 0.0012, maxblur: 0.0055 });
  const hideForDepth = [];
  const bokehRender = bokeh.render.bind(bokeh);
  bokeh.render = (...args) => {
    const vis = hideForDepth.map(o => o.visible);
    hideForDepth.forEach(o => { o.visible = false; });
    bokehRender(...args);
    hideForDepth.forEach((o, i) => { o.visible = vis[i]; });
  };
  composer.addPass(bokeh);

  const noise = noiseTexture();
  const outline = new AuraOutlinePass(scene, camera, W, H, noise);
  composer.addPass(outline);

  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.4, 0.5, 1.35);
  composer.addPass(bloom);
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
  composer.addPass(new OutputPass());
  composer.addPass(new SMAAPass());

  return {
    renderer, scene, camera, sun, sky, composer, bokeh, bloom, grade, outline, noise, hideForDepth,
    render(frame = 0) {
      grade.uniforms.seed.value = (frame * 7.31) % 100;
      composer.render();
    },
  };
}
