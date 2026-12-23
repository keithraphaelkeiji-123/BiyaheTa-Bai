// DRIFT CITY: the events in the 3D world. Everything here is light, not solid, so you can drive through it:
// - a start marker for every event: a glowing ring on the road with a tall soft beam (seen from far away)
// - during an event: the next checkpoint as a bright gate, the one after it dimmer, and the drift zone's edge
import * as THREE from '../../vendor/three.module.js';
import { EVENTS } from '../core/events.js';

export const KIND_COLOUR = { race: '#ff4a5a', time: '#20d8ff', rush: '#ff9a1f', drift: '#ff3fa4' };

/** a texture that is solid at the bottom and fades out upwards */
function fade() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 128; const g = c.getContext('2d');
  const r = g.createLinearGradient(0, 128, 0, 0); r.addColorStop(0, 'rgba(255,255,255,0.9)'); r.addColorStop(0.35, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 4, 128); return new THREE.CanvasTexture(c);
}

export function createEvents3d(scene, world) {
  const high = (x, z) => world.heightAt(x, z);
  const group = new THREE.Group(); group.name = 'events'; scene.add(group);
  const tex = fade();
  const glow = (col, opacity) => new THREE.MeshBasicMaterial({ color: col, map: tex, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
  const solid = col => new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(2.2), toneMapped: false });
  // start markers
  const starts = new THREE.Group(); group.add(starts);   // (a low glow you can see through; the map shows where they are)
  const beamG = new THREE.CylinderGeometry(3.2, 3.2, 6, 32, 1, true).translate(0, 3, 0);
  const ringG = new THREE.RingGeometry(3.0, 3.35, 48).rotateX(-Math.PI / 2);
  const kinds = {};
  for (const k of Object.keys(KIND_COLOUR)) kinds[k] = { beam: glow(KIND_COLOUR[k], 0.35), ring: solid(KIND_COLOUR[k]) };
  const m4 = new THREE.Matrix4();
  for (const k of Object.keys(kinds)) {
    const list = EVENTS.filter(ev => ev.kind === k);
    for (const [geo, mat] of [[beamG, kinds[k].beam], [ringG, kinds[k].ring]]) {
      const m = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((ev, i) => m.setMatrixAt(i, m4.makeTranslation(ev.start.x, high(ev.start.x, ev.start.z) + 0.05, ev.start.z)));
      m.computeBoundingSphere(); starts.add(m);
    }
  }
  // two gates (the next checkpoint and the one after)
  function gate() {
    const g = new THREE.Group(), W = 6.5, H = 5.2;
    const mat = solid('#20d8ff'), veil = glow('#20d8ff', 0.4);
    for (const s of [-1, 1]) g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, H, 10).translate(s * W, H / 2, 0), mat));
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, W * 2, 10).rotateZ(Math.PI / 2).translate(0, H, 0), mat));
    // chevrons on the crossbar pointing down to the gap
    for (const x of [-2, 0, 2]) for (const s of [-1, 1]) g.add(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.9, 0.09).rotateZ(s * 0.7).translate(x + s * 0.29, H - 0.75, 0), mat));
    g.add(new THREE.Mesh(new THREE.PlaneGeometry(W * 2, H).translate(0, H / 2, 0), veil));
    g.visible = false; group.add(g);
    return { g, mat, veil };
  }
  const gates = [gate(), gate()];
  // the drift zone's edge
  const zone = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 2.4, 72, 1, true).translate(0, 1.2, 0), glow(KIND_COLOUR.drift, 0.7));
  zone.visible = false; group.add(zone);
  const col = new THREE.Color();
  return {
    group, starts, gates, zone,
    /** run: the event being driven, or null */
    update(run, time) {
      starts.visible = !run;
      if (!run) {
        const p = 0.13 + 0.05 * Math.sin(time * 2.4);
        for (const k of Object.values(kinds)) k.beam.opacity = p;
      }
      zone.visible = !!(run && run.ev.zone);
      if (zone.visible) { zone.position.set(run.ev.zone.x, 0, run.ev.zone.z); zone.scale.set(run.ev.zone.r, 1, run.ev.zone.r); zone.material.opacity = run.outside > 0 ? 0.9 : 0.4; }
      gates.forEach((q, k) => {
        const gs = run ? run.ev.gates : [], i = run ? run.next + k : 0, p = gs[i];
        q.g.visible = !!p; if (!p) return;
        const a = i ? gs[i - 1] : run.ev.start, b = gs[i + 1] || p;
        // turned half way between the way in and the way out, so a corner gate is easy to read from both
        const inA = Math.atan2(p.x - a.x, p.z - a.z), outA = b === p ? inA : Math.atan2(b.x - p.x, b.z - p.z);
        const turn = Math.atan2(Math.sin(outA - inA), Math.cos(outA - inA));
        q.g.position.set(p.x, high(p.x, p.z), p.z); q.g.rotation.y = inA + turn / 2;
        const last = i === gs.length - 1;
        col.set(last ? '#ffcf3a' : KIND_COLOUR[run.ev.kind]);
        q.mat.color.copy(col).multiplyScalar(k ? 0.5 : 2.4 + 0.6 * Math.sin(time * 6)); q.veil.color.copy(col); q.veil.opacity = k ? 0.08 : 0.3;
      });
    }
  };
}
