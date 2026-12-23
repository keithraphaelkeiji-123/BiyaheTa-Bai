// DRIFT CITY: missions, called events in the code (no graphics, tested in Node). Four kinds:
// - 'race'  against computer rivals (core/racers.js), one or more laps; medals for finishing 1st, 2nd or 3rd
// - 'time'  time trial: drive through every checkpoint in order; medals for the finishing time
// - 'rush'  checkpoint rush: the clock runs down and every checkpoint adds seconds; medals for the time left
// - 'drift' drift trial: score as many drift points as you can before the clock runs out
// Medals pay money: the full prize the first time you win each medal, a quarter of it when you repeat it.
// The medal times are proven by a test in which a computer driver drives each route with the real physics.
import { roadAt, LANE, BLOCK, ROAD } from './city.js';
import { ringPoint, RING_LENGTH } from './outskirts.js';
import { mountain, SUMMIT } from './mountain.js';

export const GATE_R = 9;            // how close to a checkpoint's middle counts as through it (metres)
export const COUNTDOWN = 3;
const X = i => roadAt(i);           // grid roads 0..6 on either axis
const g = (i, j) => ({ x: X(i), z: X(j) });
const ring = f => { const p = ringPoint(RING_LENGTH * f, -(LANE + 1.9)); return { x: p.x, z: p.z }; };
const lot = { x: X(3) + BLOCK / 2 + ROAD / 2, z: X(1) + BLOCK / 2 + ROAD / 2 };

// a race's gates: the way to the lap line, then the lap as many times as there are laps
const laps = (first, lap, n) => [...first, ...Array.from({ length: n }, () => lap).flat()];
const onRing = (f, off, back) => { const p = ringPoint(RING_LENGTH * f - back, -(LANE + 1.9) + off); return { x: p.x, z: p.z, yaw: p.yaw }; };
const Z1 = X(1), Z0 = X(0), XL = X(2) - LANE / 2 - 0.2, X1 = X(1) - LANE / 2 - 0.2;

// the mountain pass: s metres from the ring, driving up (dir 1) or down (-1) in the right-hand lane
const M = mountain(), onPass = (s, dir, off = -2.6) => { const p = M.at(s, off * dir); return { x: p.x, z: p.z, yaw: dir > 0 ? p.yaw : p.yaw + Math.PI }; };
const passGates = (from, to, n) => Array.from({ length: n }, (_, k) => { const p = M.at(from + (to - from) * (k + 1) / n); return { x: p.x, z: p.z }; });

// gates: the route. Street corners are given by their grid roads, so every leg follows a real street.
export const EVENTS = [
  { id: 'grandprix', name: 'Downtown Grand Prix', kind: 'race', desc: 'Two laps round the towers against three rivals. Win the race.',
    start: { x: XL, z: Z1 + 11, yaw: 0 }, grid: [{ x: XL, z: Z1 + 40, yaw: 0 }, { x: XL + 3.6, z: Z1 + 32, yaw: 0 }, { x: XL, z: Z1 + 25, yaw: 0 }],
    gates: laps([g(2, 2)], [g(2, 4), g(3, 4), g(4, 4), g(4, 3), g(4, 2), g(3, 2), g(2, 2)], 2), first: 1, lapLen: 7, laps: 2,
    rivals: [{ car: 'shiro', skill: 0.8, top: 22, paint: '#d8312a' }, { car: 'rondo', skill: 0.75, top: 19, paint: '#f2c230' }, { car: 'kaze', skill: 0.75, top: 16.5, paint: '#22b07a' }], medals: [1, 2, 3], prize: [6000, 3500, 1500] },
  { id: 'ringrace', name: 'Highway Sprint', kind: 'race', desc: 'One flat-out lap of the ring highway. Three rivals, no brakes needed. Almost.', gateR: 14, road: 'ring',
    start: onRing(0.035, 0, 0), grid: [onRing(0.035, -1.8, -24), onRing(0.035, 1.8, -16), onRing(0.035, -1.8, -8)],
    gates: [0.09, 0.18, 0.27, 0.36, 0.45, 0.54, 0.63, 0.72, 0.81, 0.9, 0.99].map(ring), first: 0, lapLen: 11, laps: 1,
    rivals: [{ car: 'shiro', skill: 0.86, top: 48, paint: '#17a6d6' }, { car: 'kaze', skill: 0.76, top: 42, paint: '#ff7a1a' }, { car: 'rondo', skill: 0.62, top: 36, paint: '#8c9096' }], medals: [1, 2, 3], prize: [6500, 3800, 1600] },
  { id: 'duel', name: 'Crosstown Duel', kind: 'race', desc: 'Corner to corner across the city against the Tsurugi. Bring a tuned car.',
    start: { x: X1, z: Z0 + 11, yaw: 0 }, grid: [{ x: X1 + 3.6, z: Z0 + 17, yaw: 0 }],
    gates: [g(1, 2), g(3, 2), g(3, 4), g(5, 4), g(5, 5), g(2, 5), g(2, 3), g(1, 3), g(1, 1)], first: 0, lapLen: 9, laps: 1,
    rivals: [{ car: 'tsurugi', skill: 0.97, paint: '#1c1c1f' }], medals: [1, 0, 0], prize: [12000, 0, 0] },
  { id: 'touge', name: 'Midnight Touge', kind: 'race', desc: 'Two cars, one mountain, downhill. First to the bottom wins.', gateR: 9, road: 'pass', dir: -1,
    start: onPass(M.LENGTH - 24, -1), grid: [onPass(M.LENGTH - 34, -1, 2.4)], gates: passGates(M.LENGTH - 40, 60, 12), first: 0, lapLen: 12, laps: 1,
    rivals: [{ car: 'shiro', skill: 0.86, top: 27, paint: '#f2f2ee' }], medals: [1, 0, 0], prize: [9000, 0, 0] },
  { id: 'climb', name: 'Mountain Climb', kind: 'time', desc: 'From the gate to the summit. Every hairpin counts, and the hill eats your speed.', gateR: 9, road: 'pass', dir: 1,
    start: onPass(46, 1), gates: [...passGates(60, M.LENGTH - 30, 11), { x: SUMMIT.x, z: SUMMIT.z }],
    medals: [80, 90, 115], prize: [5000, 3000, 1400] },
  { id: 'downtown', name: 'Downtown Loop', kind: 'time', desc: 'One lap round the towers. Brake for the corners, or slide through them.',
    start: { x: X(2) - LANE / 2 - 0.2, z: X(1) + 24, yaw: 0 }, gates: [g(2, 2), g(2, 4), g(3, 4), g(4, 4), g(4, 3), g(4, 2), g(3, 2), g(2, 2)],
    medals: [35, 40, 52], prize: [3000, 1800, 900] },
  { id: 'ring', name: 'Ring Road Sprint', kind: 'time', desc: 'Flat out: one full lap of the ring highway.', gateR: 14, road: 'ring',
    start: { ...ring(0.02), yaw: Math.PI / 2 }, gates: [0.09, 0.18, 0.27, 0.36, 0.45, 0.54, 0.63, 0.72, 0.81, 0.9, 0.99].map(ring),
    medals: [80, 95, 130], prize: [4000, 2400, 1200] },
  { id: 'zigzag', name: 'Zigzag Rush', kind: 'rush', desc: 'Ninety-degree corners all the way across town. Each checkpoint adds time.',
    start: { x: X(1) - LANE / 2 - 0.2, z: X(0) + 24, yaw: 0 }, gates: [g(1, 1), g(2, 1), g(2, 2), g(3, 2), g(3, 3), g(4, 3), g(4, 4), g(5, 4), g(5, 5)],
    time: 16, add: 7, medals: [24, 16, 5], prize: [4500, 2700, 1300] },
  { id: 'harbour', name: 'Harbour Dash', kind: 'rush', desc: 'From downtown, over the ring and round the Ferris wheel.',
    start: { x: X(3) - LANE / 2 - 0.2, z: X(1) - 24, yaw: Math.PI }, gates: [g(3, 0), { x: 0, z: -306 }, { x: -14, z: -352 }, { x: -25, z: -400 }, { x: 0, z: -442 }, { x: 45, z: -445 }, { x: 74, z: -405 }, { x: 60, z: -362 }, { x: 4, z: -342 }],
    time: 20, add: 5, medals: [28, 20, 7], prize: [4500, 2700, 1300] },
  { id: 'lot', name: 'Drift Lot Showdown', kind: 'drift', desc: 'Sixty seconds in the drift lot. Stay inside the marked zone.',
    start: { x: lot.x, z: lot.z - 20, yaw: 0 }, zone: { x: lot.x, z: lot.z, r: 46 }, gates: [], time: 60, medals: [15000, 8000, 3000], prize: [4000, 2400, 1200] },
  { id: 'slide', name: 'Downhill Slide', kind: 'drift', desc: 'Two minutes from the summit down. Let the hill push you, and link the hairpins.',
    start: onPass(M.LENGTH - 60, -1), gates: [], time: 120, medals: [40000, 18000, 7000], prize: [6500, 3800, 1800] },
  { id: 'midnight', name: 'Midnight Drift', kind: 'drift', desc: 'Ninety seconds, anywhere you like. Link the corners and keep the chain alive.',
    start: { x: X(4) - LANE / 2 - 0.2, z: X(2) + 24, yaw: 0 }, gates: [], time: 90, medals: [40000, 20000, 8000], prize: [6000, 3600, 1800] }
];
export const EVENT_IDS = EVENTS.map(e => e.id);
export const MEDALS = ['gold', 'silver', 'bronze'];
export const eventById = id => EVENTS.find(e => e.id === id) || null;

/** is a smaller result better? (a finishing time, a finishing place) */
const low = ev => ev.kind === 'time' || ev.kind === 'race';
/** the medal for a result: 0 gold, 1 silver, 2 bronze, -1 none */
export function medalFor(ev, value) {
  for (let k = 0; k < 3; k++) if (low(ev) ? value <= ev.medals[k] : value >= ev.medals[k]) return k;
  return -1;
}
export const better = (ev, a, b) => b === undefined || b === null || (low(ev) ? a < b : a > b);

/** a new run of an event */
export function startEvent(ev) {
  return { ev, phase: 'countdown', count: COUNTDOWN, next: 0, elapsed: 0, left: ev.time || 0, score: 0, outside: 0, value: null, medal: -1, reason: '', lap: 1, lapStart: 0, bestLap: null, place: ev.rivals ? ev.rivals.length + 1 : 1 };
}

/**
 * Advances a run by dt seconds for car c. banked: drift points banked this frame; chain: points in the drift
 * chain still running; place: your place in a race. Returns what happened: null | 'tick' (3, 2, 1) | 'go' | 'gate' | 'finish' | 'fail'
 */
export function updateEvent(run, c, dt, banked = 0, chain = 0, place = 1) {
  const ev = run.ev;
  if (run.phase === 'done') return null;
  if (run.phase === 'countdown') {
    const before = Math.ceil(run.count);
    run.count -= dt;
    if (run.count <= 0) { run.phase = 'run'; return 'go'; }
    return Math.ceil(run.count) !== before ? 'tick' : null;
  }
  run.elapsed += dt;
  run.place = place;
  if (!low(ev)) run.left = Math.max(0, run.left - dt);
  if (ev.kind === 'drift') {
    if (ev.zone) {
      const out = Math.hypot(c.x - ev.zone.x, c.z - ev.zone.z) > ev.zone.r;
      run.outside = out ? run.outside + dt : 0;
      if (!out) run.score += banked;                  // points banked outside the zone do not count
      if (run.outside > 5) return finish(run, 'fail', 'You left the drift zone');
      chain = out ? 0 : chain;
    } else run.score += banked;
    // a chain still going when the clock stops counts too
    if (run.left <= 0) { run.score += Math.round(chain); return finish(run, 'finish', '', run.score); }
    return null;
  }
  const gt = ev.gates[run.next];
  if (Math.hypot(c.x - gt.x, c.z - gt.z) < (ev.gateR || GATE_R)) {
    run.next++;
    if (ev.kind === 'rush' && run.next < ev.gates.length) run.left += ev.add;
    if (ev.kind === 'race' && run.next > ev.first && (run.next - ev.first) % ev.lapLen === 0) {   // over the lap line
      const t = run.elapsed - run.lapStart; run.bestLap = run.bestLap === null ? t : Math.min(run.bestLap, t); run.lapStart = run.elapsed;
      if (run.next < ev.gates.length) { run.lap++; return 'lap'; }
    }
    if (run.next >= ev.gates.length) return finish(run, 'finish', '', ev.kind === 'race' ? place : ev.kind === 'time' ? run.elapsed : run.left);
    return 'gate';
  }
  if (ev.kind === 'rush' && run.left <= 0) return finish(run, 'fail', 'Out of time');
  if (ev.kind === 'race' ? run.elapsed > 420 : ev.kind === 'time' && run.elapsed > ev.medals[2] * 3) return finish(run, 'fail', 'Out of time');
  return null;
}
function finish(run, how, reason, value = null) {
  run.phase = 'done'; run.reason = reason; run.value = value;
  run.medal = value === null ? -1 : medalFor(run.ev, value);
  return how;
}

/**
 * Writes a finished run into the save: best result, best medal, prize. Returns { coins, record, newMedal }.
 * save.events[id] = { best, medal, lap (best lap, races only) } (medal 0 gold .. 2 bronze, -1 none)
 */
export function recordEvent(save, run) {
  if (run.value === null) return { coins: 0, record: false, newMedal: false };
  const id = run.ev.id, old = save.events[id] || { best: null, medal: -1 };
  const record = better(run.ev, run.value, old.best);
  const newMedal = run.medal >= 0 && (old.medal < 0 || run.medal < old.medal);
  const coins = run.medal < 0 ? 0 : newMedal ? run.ev.prize[run.medal] : Math.round(run.ev.prize[run.medal] / 4);
  save.events[id] = { best: record ? Math.round(run.value * 100) / 100 : old.best, medal: newMedal ? run.medal : old.medal };
  if (run.bestLap !== null) save.events[id].lap = Math.round(Math.min(run.bestLap, old.lap ?? Infinity) * 100) / 100;
  save.money += coins; save.earned = (save.earned || 0) + coins;
  return { coins, record, newMedal };
}

/** after R in an event with a route or a zone: back to the last checkpoint passed (or the start), facing the next one */
export function eventSpot(run) {
  const ev = run.ev, a = run.next > 0 ? ev.gates[run.next - 1] : ev.start, b = ev.gates[run.next];
  if (!run.next || !b) return { ...ev.start };
  return { x: a.x, z: a.z, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
}

/** 1:23.45 */
export function timeText(t) {
  t = Math.round(t * 100) / 100;   // round first, or 59.996 reads 0:60.00
  const m = Math.floor(t / 60), s = Math.max(0, t - m * 60);
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`;
}
export const ordinal = n => n + (['th', 'st', 'nd', 'rd'][n] || 'th');
/** a result or medal target in words */
export const valueText = (ev, v) => v === null || v === undefined ? '--' : ev.kind === 'race' ? ordinal(v) : ev.kind === 'time' ? timeText(v) : ev.kind === 'rush' ? `${v.toFixed(1)} s left` : `${Math.round(v).toLocaleString('en-US')} pts`;
