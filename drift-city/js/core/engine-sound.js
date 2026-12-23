// DRIFT CITY: engine sound, worked out from how an engine makes it (no recordings; tested in Node). Each cylinder
// fires once every two turns; every firing is a short thump that rings in the exhaust pipe. The number of cylinders,
// how evenly they fire and the notes of the pipe make a small four sound like a four and a V8 burble. For each car,
// loops are made at three engine speeds, on and off the gas; the game blends them and shifts their pitch.
export const ENGINES = {
  // fire: when each cylinder fires (0..1 of the two-turn cycle); pipe: [note in Hz, loudness, how fast it dies away]
  rondo: { fire: [0, 0.25, 0.5, 0.75], pipe: [[92, 1, 55], [210, 0.55, 80], [455, 0.3, 140], [980, 0.14, 260]], rasp: 0.35 },
  kaze: { fire: [0, 0.22, 0.5, 0.72], pipe: [[118, 0.9, 60], [285, 0.6, 90], [640, 0.34, 170], [1450, 0.16, 330]], rasp: 0.45 },   // slightly uneven: a flat-four throb
  shiro: { fire: [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6], pipe: [[135, 0.8, 80], [340, 0.7, 120], [820, 0.42, 200], [1900, 0.2, 380]], rasp: 0.5 },
  tsurugi: { fire: [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6], pipe: [[88, 1, 60], [235, 0.75, 90], [560, 0.4, 150], [1240, 0.18, 280]], rasp: 0.38 },
  raiden: { fire: [0, 0.095, 0.25, 0.375, 0.5, 0.655, 0.75, 0.875], pipe: [[58, 1.2, 38], [128, 0.8, 55], [300, 0.36, 100], [720, 0.14, 210]], rasp: 0.32 }   // uneven: the V8 burble
};
export const ANCHORS = [1500, 3400, 6400];      // the engine speeds the loops are made at
export const CYCLES = 14;

/** one loop: Float32Array, exactly CYCLES engine cycles long, joining end to start without a click */
export function engineLoop(id, rpm, load, rate = 44100, rand = Math.random) {
  const E = ENGINES[id] || ENGINES.rondo, L = Math.round(CYCLES * 120 / rpm * rate), out = new Float32Array(L), tail = Math.min(L, Math.round(rate * 0.055));
  const own = E.fire.map((_, k) => 0.9 + 0.2 * ((k * 0.618) % 1));                 // no two cylinders are quite the same
  // the ring of the exhaust pipe is the same for every firing: work it out once
  const ring = new Float32Array(tail), hiss = new Float32Array(tail);
  for (let i = 0; i < tail; i++) {
    const t = i / rate, attack = Math.min(1, t * 2600); let v = 0;
    for (const [hz, g, die] of E.pipe) v += g * Math.exp(-t * die * (load ? 1 : 1.5)) * Math.sin(6.28318 * hz * t);
    ring[i] = v * attack; hiss[i] = E.rasp * (load ? 2.4 : 1.2) * Math.exp(-t * (load ? 190 : 260)) * attack;
  }
  const soft = load ? 0.45 : 0.16;
  for (let c = 0; c < CYCLES; c++) E.fire.forEach((f, k) => {
    const from = Math.round((c + f) / CYCLES * L), amp = own[k] * (0.92 + rand() * 0.16); let low = 0;
    for (let i = 0, q = from % L; i < tail; i++) { low += ((rand() * 2 - 1) - low) * soft; out[q] += (ring[i] + low * hiss[i]) * amp; if (++q === L) q = 0; }
  });
  // take away the constant part, warm it up (soft clipping) and bring every loop to the same loudness
  let mean = 0; for (const v of out) mean += v; mean /= L;
  let e = 0; for (let i = 0; i < L; i++) { out[i] = Math.tanh((out[i] - mean) * (load ? 0.9 : 0.55)); e += out[i] * out[i]; }
  const k = 0.2 / Math.sqrt(e / L); for (let i = 0; i < L; i++) out[i] = Math.max(-1, Math.min(1, out[i] * k));
  return out;
}
/** how loud each of the three loops plays at this engine speed (they add up to 1 in power) */
export function blend(rpm) {
  const x = Math.log(Math.max(ANCHORS[0], Math.min(ANCHORS[2], rpm))), a = ANCHORS.map(Math.log), i = x < a[1] ? 0 : 1, t = (x - a[i]) / (a[i + 1] - a[i]);
  const g = [0, 0, 0]; g[i] = Math.cos(t * Math.PI / 2); g[i + 1] = Math.sin(t * Math.PI / 2); return g;
}
