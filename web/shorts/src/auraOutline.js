// Screen-space fire outline (the "aura edit" look in the reference shorts):
// render the character's silhouette, blur it, push it upward through scrolling noise
// into flame tongues and add it only outside the body, plus a faint rim inside.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export const AURA_LAYER = 2;

const quadVS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const BlurShader = {
  uniforms: { tMap: { value: null }, dir: { value: new THREE.Vector2() } },
  vertexShader: quadVS,
  fragmentShader: /* glsl */`
    uniform sampler2D tMap; uniform vec2 dir; varying vec2 vUv;
    void main(){
      float w[7]; w[0]=0.1964; w[1]=0.1748; w[2]=0.1232; w[3]=0.0689; w[4]=0.0305; w[5]=0.0107; w[6]=0.003;
      float s = texture2D(tMap, vUv).r * w[0];
      for (int i = 1; i < 7; i++){ s += (texture2D(tMap, vUv + dir*float(i)).r + texture2D(tMap, vUv - dir*float(i)).r) * w[i]; }
      gl_FragColor = vec4(vec3(s), 1.0);
    }`,
};

const CompositeShader = {
  uniforms: {
    tDiffuse: { value: null }, tMask: { value: null }, tBlur: { value: null }, tNoise: { value: null },
    amount: { value: 0 }, time: { value: 0 },
    cCore: { value: new THREE.Vector3() }, cMid: { value: new THREE.Vector3() }, cEdge: { value: new THREE.Vector3() },
  },
  vertexShader: quadVS,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse, tMask, tBlur, tNoise; uniform float amount, time; uniform vec3 cCore, cMid, cEdge;
    varying vec2 vUv;
    void main(){
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      vec2 p = vUv * vec2(1.0, 1.7778);
      float n1 = texture2D(tNoise, p * 1.6 + vec2(0.0, -time * 0.75)).r;
      float n2 = texture2D(tNoise, p * 4.2 + vec2(0.37, -time * 1.9)).r;
      float n3 = texture2D(tNoise, p * 9.0 + vec2(0.71, -time * 3.1)).r;
      // sample the blurred silhouette *below* this pixel so the glow licks upward
      vec2 duv = vUv + vec2((n1 - 0.5) * 0.028, -(0.006 + 0.05 * n2 * n2));
      float halo = texture2D(tBlur, duv).r;
      float inside = texture2D(tMask, vUv).r;
      float f = halo * (0.2 + 1.35 * n2 + 0.45 * n3);
      f = smoothstep(0.16, 0.8, f) * (1.0 - inside);
      vec3 fire = f > 0.7 ? mix(cMid, cCore, (f - 0.7) / 0.3) : mix(cEdge, cMid, f / 0.7);
      col = mix(col, col * 0.55, min(1.0, f * amount * 0.6)) + fire * f * amount * 1.55;   // flames partly cover what's behind
      float rim = inside * (1.0 - smoothstep(0.18, 0.42, texture2D(tBlur, vUv).r));
      col += cMid * rim * amount * 0.22;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export class AuraOutlinePass extends Pass {
  constructor(scene, camera, W, H, noise) {
    super();
    this.scene = scene;
    this.camera = camera;
    this.mask = new THREE.WebGLRenderTarget(W / 2, H / 2);
    this.blurA = new THREE.WebGLRenderTarget(W / 4, H / 4, { type: THREE.HalfFloatType });
    this.blurB = this.blurA.clone();
    this.maskMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.blurMat = new THREE.ShaderMaterial(BlurShader);
    this.blurMat.uniforms = THREE.UniformsUtils.clone(BlurShader.uniforms);
    this.comp = new THREE.ShaderMaterial(CompositeShader);
    this.comp.uniforms = THREE.UniformsUtils.clone(CompositeShader.uniforms);
    this.comp.uniforms.tNoise.value = noise;
    this.quad = new FullScreenQuad();
    this.texel = new THREE.Vector2(4 / W, 4 / H);
    this.amount = 0;
    this.time = 0;
    this.spread = 1.6;
  }

  setPalette(p) {
    this.comp.uniforms.cCore.value.set(...p.core);
    this.comp.uniforms.cMid.value.set(...p.mid);
    this.comp.uniforms.cEdge.value.set(...p.edge);
  }

  render(renderer, writeBuffer, readBuffer) {
    const out = this.renderToScreen ? null : writeBuffer;
    if (this.amount > 0.001) {
      // 1. silhouette mask (character layer only)
      const cam = this.camera, scene = this.scene;
      const mask = cam.layers.mask, bg = scene.background, ov = scene.overrideMaterial, fog = scene.fog;
      const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
      cam.layers.set(AURA_LAYER);
      scene.overrideMaterial = this.maskMat;
      scene.background = null;
      scene.fog = null;
      renderer.setRenderTarget(this.mask);
      renderer.setClearColor(0x000000, 1);
      renderer.clear();
      renderer.render(scene, cam);
      cam.layers.mask = mask;
      scene.overrideMaterial = ov;
      scene.background = bg;
      scene.fog = fog;
      renderer.setClearColor(cc, ca);
      // 2. wide blur (two separable passes)
      const tx = this.texel.x * this.spread, ty = this.texel.y * this.spread;
      this.quadRender(renderer, this.blurMat, { tMap: this.mask.texture, dir: [tx, 0] }, this.blurA);
      this.quadRender(renderer, this.blurMat, { tMap: this.blurA.texture, dir: [0, ty] }, this.blurB);
      this.quadRender(renderer, this.blurMat, { tMap: this.blurB.texture, dir: [tx * 1.8, 0] }, this.blurA);
      this.quadRender(renderer, this.blurMat, { tMap: this.blurA.texture, dir: [0, ty * 1.8] }, this.blurB);
    }
    // 3. composite
    const u = this.comp.uniforms;
    u.tDiffuse.value = readBuffer.texture;
    u.tMask.value = this.mask.texture;
    u.tBlur.value = this.blurB.texture;
    u.amount.value = this.amount;
    u.time.value = this.time;
    this.quad.material = this.comp;
    renderer.setRenderTarget(out);
    this.quad.render(renderer);
  }

  quadRender(renderer, mat, uniforms, target) {
    for (const [k, v] of Object.entries(uniforms)) {
      if (Array.isArray(v)) mat.uniforms[k].value.set(...v); else mat.uniforms[k].value = v;
    }
    this.quad.material = mat;
    renderer.setRenderTarget(target);
    this.quad.render(renderer);
  }
}
