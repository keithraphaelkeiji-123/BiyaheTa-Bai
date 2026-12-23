// DRIFT CITY: surfaces. Medium and High use physically based materials (roughness, metal, reflections). Low, which
// phones use, gets the simple kind: the same pictures and colours for a fraction of the work per pixel. That is what
// lets a phone draw a sharp picture instead of a blurry one.
import * as THREE from '../../vendor/three.module.js';
const RICH = ['roughness', 'metalness', 'roughnessMap', 'metalnessMap', 'normalMap', 'normalScale', 'bumpMap', 'bumpScale', 'envMapIntensity'];
/** Low only: at night the road gives back a little of the city's light (the better levels mirror it for real) */
export const nightRoad = (quality, mat, n) => { if (quality < 1) { mat.emissive.set('#4b4a86'); mat.emissiveMap = mat.map; mat.emissiveIntensity = n * 0.55; } };
export const surface = (quality, o) => {
  if (quality >= 1) return new THREE.MeshStandardMaterial(o);
  const p = { ...o }; for (const k of RICH) delete p[k]; return new THREE.MeshLambertMaterial(p);
};
