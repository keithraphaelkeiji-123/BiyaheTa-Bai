// DRIFT CITY: the two camera views.
// - chase: behind and above the car on a soft spring. It pulls back and widens with speed, swings round
//   lazily in a drift so you can see the car's angle, and moves closer if a building would block the view.
// - cockpit: at the driver's eyes inside the car. The head leans a little with braking and cornering forces
//   and looks into the corner while steering or drifting.
import * as THREE from '../../vendor/three.module.js';

export const VIEWS = ['chase', 'cockpit'];

/** opts (read live): distance 'near' | 'normal' | 'far', shake: true | false */
export function createCameras(camera, model, city, opts = {}) {
  let view = 'chase';
  const pos = new THREE.Vector3(), look = new THREE.Vector3(), tmp = new THREE.Vector3();
  let camYaw = 0, dist = 6, fov = 62, init = true, shake = 0, headX = 0, headZ = 0, headLook = 0;
  const api = {
    get view() { return view; },
    set view(v) { view = VIEWS.includes(v) ? v : 'chase'; init = true; if (model.interior) model.interior.visible = view === 'cockpit'; },
    next() { api.view = VIEWS[(VIEWS.indexOf(view) + 1) % VIEWS.length]; return view; },
    snap() { init = true; },
    /** call every frame after the car moved */
    update(c, dt) {
      const k = Math.min(1, dt * 60);
      const speed = c.speed, vk = Math.min(1, speed / 45);
      shake = Math.max(shake * Math.pow(0.02, dt), Math.min(1, c.impact / 12));
      if (view === 'chase') {
        // the camera's heading: follows where the car is going (its velocity) blended with where it points,
        // so in a drift the car is seen at an angle
        const velYaw = speed > 2 ? Math.atan2(c.vx, c.vz) : c.yaw;
        const reversing = c.forward < -1;
        let target = reversing ? c.yaw : velYaw;
        const blend = Math.min(1, speed / 10);
        target = angleLerp(c.yaw, target, blend * 0.6);
        if (init) camYaw = target;
        camYaw = angleLerp(camYaw, target, 1 - Math.pow(0.03, dt));
        dist += (5.6 + vk * 2.4 - dist) * (1 - Math.pow(0.1, dt));
        const h = 1.75 + vk * 0.35;
        const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
        // keep the view clear of buildings: shorten the boom if a wall is between the car and the camera
        const want = dist * ({ near: 0.82, far: 1.3 }[opts.distance] || 1);
        const free = city ? city.blocked(c.x, c.z, c.x - fx * want, c.z - fz * want, c.y + h) : 1;
        const d = Math.max(1.6, want * free);
        // on a hill the camera swings with the slope, and never dips into the ground
        const tilt = Math.tan(c.climb || 0) * (fx * Math.sin(c.yaw) + fz * Math.cos(c.yaw));
        tmp.set(c.x - fx * d, c.y + h + (1 - free) * 1.2 - tilt * d * 0.75, c.z - fz * d);
        if (city) tmp.y = Math.max(tmp.y, city.heightAt(tmp.x, tmp.z) + 0.8);
        if (init) pos.copy(tmp); else pos.lerp(tmp, 1 - Math.pow(0.0005, dt));
        // never inside the car itself
        camera.position.copy(pos);
        look.set(c.x + fx * 2.2, c.y + 0.85 + tilt * 2.2, c.z + fz * 2.2);
        camera.lookAt(look);
        // a slide or the nitro opens the view a little: it feels faster
        fov += (60 + vk * 14 + Math.min(5, Math.abs(c.slip) * 8) * Math.min(1, speed / 12) + (c.boosting ? 7 : 0) - fov) * Math.min(1, dt * 3);
        camera.near = 0.1;
      } else {
        // cockpit: eye point in the car, carried with the body's pitch and roll
        headX += (THREE.MathUtils.clamp(-c.ay * 0.004, -0.05, 0.05) - headX) * Math.min(1, dt * 6);
        headZ += (THREE.MathUtils.clamp(c.ax * 0.003, -0.04, 0.04) - headZ) * Math.min(1, dt * 6);
        headLook += ((c.steer * 0.5 - c.slip * 0.55) - headLook) * Math.min(1, dt * 4);
        model.body.updateMatrixWorld(true);
        tmp.copy(model.eye); tmp.x += headX; tmp.z += headZ;
        camera.position.copy(tmp.applyMatrix4(model.body.matrixWorld));
        const ly = c.yaw + THREE.MathUtils.clamp(headLook, -0.6, 0.6);
        look.set(camera.position.x + Math.sin(ly) * 10, camera.position.y - 0.75 + c.pitch * 4 + Math.tan(c.climb || 0) * 10, camera.position.z + Math.cos(ly) * 10);
        camera.lookAt(look);
        camera.rotateZ(-c.roll * 0.6);
        fov += (76 + vk * 6 - fov) * Math.min(1, dt * 3);
        camera.near = 0.04;
      }
      if (shake > 0.01 && opts.shake !== false) {
        camera.position.x += (Math.random() - 0.5) * shake * 0.15; camera.position.y += (Math.random() - 0.5) * shake * 0.12;
      }
      if (Math.abs(camera.fov - fov) > 0.01 || init) { camera.fov = fov; camera.updateProjectionMatrix(); }
      init = false;
      void k;
    }
  };
  return api;
}

function angleLerp(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
