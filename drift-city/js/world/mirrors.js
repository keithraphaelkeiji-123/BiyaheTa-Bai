// DRIFT CITY: working mirrors in the cockpit (Medium and High). One camera looks back from the car into a wide
// picture; the middle mirror shows its middle, the door mirrors its two ends. Drawn every second frame, and only
// in the cockpit view, so it costs nothing when you drive in the chase view.
import * as THREE from '../../vendor/three.module.js';

export function createMirrors(renderer, scene, quality) {
  const W = quality >= 2 ? 640 : 384, H = W / 4, rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
  const cam = new THREE.PerspectiveCamera(24, W / H, 0.3, 700), p = new THREE.Vector3(), t = new THREE.Vector3();
  let tick = 0;
  return {
    texture: rt.texture,
    /** hidden: things not to draw (your own car, rain on the lens side ...) */
    render(model, hidden) {
      if (tick++ & 1) return;
      model.body.updateMatrixWorld(true);
      cam.position.copy(p.set(0, 1.12, -1.4).applyMatrix4(model.body.matrixWorld)); cam.up.set(0, 1, 0); cam.lookAt(t.set(0, 0.95, -12).applyMatrix4(model.body.matrixWorld));
      const was = hidden.map(o => o.visible); for (const o of hidden) o.visible = false;
      const old = renderer.getRenderTarget(), tm = renderer.toneMapping, auto = renderer.shadowMap.autoUpdate;
      renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam);
      renderer.setRenderTarget(old); renderer.toneMapping = tm; renderer.shadowMap.autoUpdate = auto;
      hidden.forEach((o, i) => { o.visible = was[i]; });
    }
  };
}
