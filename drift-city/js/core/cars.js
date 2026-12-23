// DRIFT CITY: the cars and how each one drives. Plain data (tested in Node); the 3D models are in vehicles/.
// All names and designs are original (no real car brands). Units: metres, kilograms, seconds, newtons,
// newton-metres, radians. look: wing 'gt' (big wing on stands) | 'duck' (small lip) | 'none'; tails 'round'
// (twin round lamps) | 'bar' (light bar); rims colour.

const base = {
  cgHeight: 0.48, wheelRadius: 0.31, height: 1.3,
  gears: [3.3, 2.15, 1.55, 1.2, 0.98, 0.8], reverse: 3.3, efficiency: 0.86,
  handbrake: 0.9, maxSteer: 0.58, steerSpeed: 3.2, rolling: 14
};
const car = o => ({ ...base, ...o, engine: { idle: 900, ...o.engine }, tire: { B: 8.5, C: 1.45, ...o.tire } });

export const CARS = {
  rondo: car({
    id: 'rondo', name: 'Rondo S2', class: 'Starter', price: 0,
    desc: 'A light rear-wheel-drive coupe. Not fast, but balanced and playful: the perfect car to learn to drift.',
    mass: 1180, wheelbase: 2.48, frontToCg: 1.2, track: 1.52, length: 4.2, width: 1.8,
    engine: { maxTorque: 215, peakRpm: 4800, redline: 7200 }, final: 4.1,
    brake: 13000, tire: { muFront: 1.05, muRear: 1.1 }, drag: 0.42,
    paint: '#5b2bd9', look: { wing: 'gt', tails: 'round', rims: '#1d1f24' }
  }),
  kaze: car({
    id: 'kaze', name: 'Kaze 86', class: 'Light', price: 35000,
    desc: 'Featherweight and eager. Less power, but it changes direction like a go-kart and slides on demand.',
    mass: 1040, wheelbase: 2.42, frontToCg: 1.16, track: 1.5, length: 4.1, width: 1.76,
    engine: { maxTorque: 205, peakRpm: 5600, redline: 7800 }, final: 4.3,
    brake: 12000, tire: { muFront: 1.04, muRear: 1.06 }, drag: 0.4, maxSteer: 0.6,
    paint: '#f2f2ee', look: { wing: 'duck', tails: 'bar', rims: '#c8ccd2' }
  }),
  shiro: car({
    id: 'shiro', name: 'Shiro RS', class: 'Sport', price: 75000,
    desc: 'A turbo sports coupe with a wide stance. Quick, stable at speed, and long smooth drifts.',
    mass: 1290, wheelbase: 2.55, frontToCg: 1.24, track: 1.56, length: 4.35, width: 1.84,
    engine: { maxTorque: 330, peakRpm: 4200, redline: 7400 }, final: 3.9,
    brake: 15000, tire: { muFront: 1.1, muRear: 1.14 }, drag: 0.4,
    paint: '#e8e8e4', look: { wing: 'gt', tails: 'round', rims: '#2a2c31' }
  }),
  tsurugi: car({
    id: 'tsurugi', name: 'Tsurugi R4', class: 'Grand Tourer', price: 140000,
    desc: 'The legend of the night streets: a twin-turbo GT coupe with a huge wing. Fast everywhere, wild with the handbrake.',
    mass: 1420, wheelbase: 2.66, frontToCg: 1.3, track: 1.6, length: 4.6, width: 1.86,
    engine: { maxTorque: 460, peakRpm: 4400, redline: 7600 }, final: 3.7,
    brake: 17000, tire: { muFront: 1.14, muRear: 1.17 }, drag: 0.38,
    paint: '#3c2bd0', look: { wing: 'gt', tails: 'round', rims: '#15161a' }
  }),
  raiden: car({
    id: 'raiden', name: 'Raiden V8', class: 'Muscle', price: 250000,
    desc: 'A heavy V8 monster. Endless torque turns every corner into smoke. Hard to tame, easy to love.',
    mass: 1620, wheelbase: 2.72, frontToCg: 1.36, track: 1.62, length: 4.75, width: 1.9,
    engine: { maxTorque: 620, peakRpm: 3800, redline: 6800 }, final: 3.4,
    brake: 18000, tire: { muFront: 1.12, muRear: 1.12 }, drag: 0.45,
    gears: [2.9, 1.95, 1.45, 1.12, 0.9, 0.74],
    paint: '#1c1c1f', look: { wing: 'duck', tails: 'bar', rims: '#b89a4a' }
  })
};
export const CAR_IDS = Object.keys(CARS);
export const STARTER = 'rondo';
export const PAINTS = ['#5b2bd9', '#3c2bd0', '#e0186e', '#d8312a', '#ff7a1a', '#f2c230', '#22b07a', '#17a6d6', '#f2f2ee', '#8c9096', '#1c1c1f', '#7a1f4a'];
export const RIMS = ['#1d1f24', '#c8ccd2', '#b89a4a', '#d8312a', '#17a6d6', '#f2f2ee'];

/** stat bars 0..1 for the garage, worked out from the numbers (not made up) */
export function carStats(s) {
  const power = s.engine.maxTorque * s.final * s.gears[0] / s.wheelRadius / s.mass;   // launch push per kg
  const top = Math.sqrt(s.engine.maxTorque * 0.8 * s.engine.redline / 1000 / s.drag);  // rough top speed measure
  return {
    speed: clamp((top - 50) / 40),
    acceleration: clamp((power - 7) / 10),
    braking: clamp((s.brake / s.mass - 8) / 5),
    handling: clamp(((s.tire.muFront + s.tire.muRear) / 2 - 0.95) / 0.25 + (1300 - s.mass) / 2000),
    drift: clamp((s.engine.maxTorque / s.mass - 0.12) / 0.3 + (s.tire.muFront - s.tire.muRear + 0.05) * 3)
  };
}
const clamp = v => Math.max(0.08, Math.min(1, v));
