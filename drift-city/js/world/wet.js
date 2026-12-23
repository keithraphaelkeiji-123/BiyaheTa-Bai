// DRIFT CITY: wet, mirror-like roads (Medium and High graphics).
// Every frame the city is also drawn upside down, as seen from below the road (a "mirror camera"), into a
// smaller picture. The road materials then show that picture where you look at them: neon signs, street
// lamps, lit windows, the sky and your car reflect in the asphalt, smeared downwards into the long streaks you
// see on a wet street at night, and stronger at low angles (like real water). Costs one extra smaller drawing
// of the scene a frame, so Low graphics keeps the cheaper painted streaks instead.
import * as THREE from '../../vendor/three.module.js';

export function createWetRoads(renderer, scene, camera, quality) {
  const size = new THREE.Vector2();
  const scale = quality >= 2 ? 0.5 : 0.35;   // the reflection picture is a fraction of the screen size
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 0 });
  const mirror = new THREE.PerspectiveCamera();
  const textureMatrix = new THREE.Matrix4();
  const uniforms = { tReflect: { value: rt.texture }, uTexMat: { value: textureMatrix }, uWet: { value: 0.6 }, uTexel: { value: new THREE.Vector2() } };
  const normal = new THREE.Vector3(0, 1, 0), origin = new THREE.Vector3(0, 0.0, 0);
  const view = new THREE.Vector3(), target = new THREE.Vector3(), lookAt = new THREE.Vector3(), rot = new THREE.Matrix4(), camPos = new THREE.Vector3();
  const plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4();
  const hidden = [];   // things not to draw in the reflection (the roads themselves, ground decals)

  /** adds the reflection to a road material (strength: 1 for asphalt, less for concrete) */
  function patch(mat, strength = 1) {
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, uniforms, { uStrength: { value: strength } });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform mat4 uTexMat; varying vec4 vReflUv; varying vec3 vWetPos;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvec4 wpWet = modelMatrix * vec4(transformed, 1.0); vReflUv = uTexMat * wpWet; vWetPos = wpWet.xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
uniform sampler2D tReflect; uniform float uWet, uStrength; uniform vec2 uTexel; varying vec4 vReflUv; varying vec3 vWetPos;
float wetHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float wetNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wetHash(i), wetHash(i + vec2(1, 0)), f.x), mix(wetHash(i + vec2(0, 1)), wetHash(i + vec2(1, 1)), f.x), f.y); }`)
        // large soft patches of lighter, worn and darker, newer asphalt: the road never looks tiled
        .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= 0.74 + 0.36 * wetNoise(vWetPos.xz * 0.045) + 0.2 * wetNoise(vWetPos.xz * 0.31 + 7.0);')
        .replace('#include <opaque_fragment>', `
{
  // puddles: some patches of the road are wetter (mirror-like) than others
  float puddle = smoothstep(0.35, 0.75, wetNoise(vWetPos.xz * 0.06) * 0.7 + wetNoise(vWetPos.xz * 0.23) * 0.3);
  vec2 uv = vReflUv.xy / vReflUv.w;
  // ripples in the water film wobble the reflection a little
  uv.x += (wetNoise(vWetPos.xz * 2.5) - 0.5) * 0.006;
  // wet streaks: average a few samples smeared downwards on screen
  vec3 r = vec3(0.0);
  for (int k = 0; k < 8; k++) r += texture2D(tReflect, uv - vec2((float(k) - 3.5) * uTexel.x * 0.6, float(k) * uTexel.y * 2.6)).rgb;
  r /= 8.0;
  vec3 V = normalize(cameraPosition - vWetPos);
  float fres = 0.12 + 0.88 * pow(1.0 - max(V.y, 0.0), 4.0);
  float k = uWet * uStrength * fres * mix(0.55, 1.0, puddle);
  outgoingLight = outgoingLight * (1.0 - k * 0.55) + r * k;
}
#include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => 'wet' + strength;
    mat.needsUpdate = true;
  }

  return {
    patch,
    hide(o) { hidden.push(o); },
    set wet(v) { uniforms.uWet.value = v; },
    get wet() { return uniforms.uWet.value; },
    /** draws the mirrored scene (call before drawing the frame) */
    render() {
      if (camera.position.x > 345) { if (!uniforms.uWet.value) return; uniforms.uWet.value = 0; return; }   // (up on the mountain no wet road is near)
      renderer.getDrawingBufferSize(size);
      const w = Math.max(2, Math.round(size.x * scale)), h = Math.max(2, Math.round(size.y * scale));
      if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
      uniforms.uTexel.value.set(1 / w, 1 / h);
      camera.updateMatrixWorld();
      camPos.setFromMatrixPosition(camera.matrixWorld);
      view.subVectors(origin, camPos);
      if (view.dot(normal) > 0) return;   // the camera is below the road: nothing to reflect
      view.reflect(normal).negate().add(origin);
      rot.extractRotation(camera.matrixWorld);
      lookAt.set(0, 0, -1).applyMatrix4(rot).add(camPos);
      target.subVectors(origin, lookAt).reflect(normal).negate().add(origin);
      mirror.position.copy(view);
      mirror.up.set(0, 1, 0).applyMatrix4(rot).reflect(normal);
      mirror.lookAt(target);
      mirror.far = camera.far; mirror.near = camera.near;
      mirror.updateMatrixWorld();
      mirror.projectionMatrix.copy(camera.projectionMatrix);
      textureMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
      textureMatrix.multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
      // bend the mirror camera's near plane onto the road, so nothing below the road shows up
      plane.setFromNormalAndCoplanarPoint(normal, origin).applyMatrix4(mirror.matrixWorldInverse);
      clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const e = mirror.projectionMatrix.elements;
      q.x = (Math.sign(clip.x) + e[8]) / e[0]; q.y = (Math.sign(clip.y) + e[9]) / e[5]; q.z = -1; q.w = (1 + e[10]) / e[14];
      clip.multiplyScalar(2 / clip.dot(q));
      e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1 - 0.003; e[14] = clip.w;
      // draw it (no new shadows, no fog changes; the roads and ground decals are left out)
      const was = hidden.map(o => o.visible);   // (some of them are hidden anyway: leave those hidden)
      for (const o of hidden) o.visible = false;
      const shadowAuto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
      const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
      const old = renderer.getRenderTarget();
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, mirror);
      renderer.setRenderTarget(old);
      renderer.toneMapping = tm; renderer.shadowMap.autoUpdate = shadowAuto;
      hidden.forEach((o, i) => { o.visible = was[i]; });
    }
  };
}
