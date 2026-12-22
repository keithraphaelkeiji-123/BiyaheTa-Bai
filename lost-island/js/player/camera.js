// LOST ISLAND: third-person camera. Orbits around the player, follows smoothly, never goes under the ground
// or the water, and can be zoomed (camera distance setting / mouse wheel / pinch).
import * as THREE from '../../vendor/three.module.js';

export function createCameraRig(camera, world) {
  const rig = {
    yaw: 0, pitch: 0.28, distance: 5.5, minDist: 2.2, maxDist: 12,
    target: new THREE.Vector3(), current: new THREE.Vector3(), first: true
  };
  const ideal = new THREE.Vector3(), look = new THREE.Vector3();

  rig.rotate = function (dx, dy) {
    rig.yaw -= dx; rig.pitch = THREE.MathUtils.clamp(rig.pitch + dy, -0.35, 1.25);
  };
  rig.zoom = function (f) { rig.distance = THREE.MathUtils.clamp(rig.distance * f, rig.minDist, rig.maxDist); };

  rig.update = function (dt, player) {
    rig.target.set(player.x, player.y + (player.mode === 'swim' ? 0.75 : player.crouching ? 1.15 : 1.55), player.z);
    // swimming: look from just above the water, or the check below pulls the camera right up to his head (fixed in 1.5)
    if (player.mode === 'swim') rig.target.y = Math.max(rig.target.y, world.waterLevelAt(player.x, player.z) + 0.75);
    if (rig.first) { rig.current.copy(rig.target); rig.first = false; }
    rig.current.lerp(rig.target, 1 - Math.exp(-14 * dt));
    // the camera sits behind the look direction (yaw 0 = looking towards +z)
    const cp = Math.cos(rig.pitch);
    let d = Math.min(rig.distance, world.interiorAt ? world.interiorAt(player.x, player.z) : Infinity);   // close up indoors
    ideal.set(rig.current.x - Math.sin(rig.yaw) * cp * d, rig.current.y + Math.sin(rig.pitch) * d, rig.current.z - Math.cos(rig.yaw) * cp * d);
    // pull in if the ground or water is in the way (sample along the line)
    for (let i = 1; i <= 10; i++) {
      const t = i / 10;
      const x = rig.current.x + (ideal.x - rig.current.x) * t, z = rig.current.z + (ideal.z - rig.current.z) * t;
      const y = rig.current.y + (ideal.y - rig.current.y) * t;
      const floor = Math.max(world.heightAt(x, z), world.waterLevelAt(x, z) + 0.25) + 0.35;
      if (y < floor) { d = Math.max(0.8, d * t * 0.95); break; }
    }
    ideal.set(rig.current.x - Math.sin(rig.yaw) * cp * d, rig.current.y + Math.sin(rig.pitch) * d, rig.current.z - Math.cos(rig.yaw) * cp * d);
    const floor = Math.max(world.heightAt(ideal.x, ideal.z), world.waterLevelAt(ideal.x, ideal.z) + 0.25) + 0.35;
    if (ideal.y < floor) ideal.y = floor;
    if (world.keepCamera) world.keepCamera(ideal);   // indoors (the chamber): stay inside the walls
    camera.position.copy(ideal);
    look.copy(rig.current);
    camera.lookAt(look);
  };
  return rig;
}
