// DRIFT CITY: the cars and how each one drives. Plain data (tested in Node); the 3D models are in vehicles/.
// All names and designs are original. Units: metres, kilograms, seconds, newtons, newton-metres, radians.

export const CARS = {
  rondo: {
    id: 'rondo', name: 'Rondo S2', class: 'Starter', price: 0,
    desc: 'A light rear-wheel-drive coupe. Not fast, but balanced and playful: the perfect car to learn to drift.',
    mass: 1180, wheelbase: 2.48, frontToCg: 1.2, cgHeight: 0.48, track: 1.52, wheelRadius: 0.31,
    length: 4.2, width: 1.8, height: 1.3,
    engine: { maxTorque: 215, peakRpm: 4800, redline: 7200, idle: 900 },
    gears: [3.3, 2.15, 1.55, 1.2, 0.98, 0.8], reverse: 3.3, final: 4.1, efficiency: 0.86,
    brake: 13000, handbrake: 0.9,
    tire: { muFront: 1.05, muRear: 1.1, B: 8.5, C: 1.45 },
    maxSteer: 0.58, steerSpeed: 3.2,
    drag: 0.42, rolling: 14,
    paint: '#d8312a'
  }
};
export const STARTER = 'rondo';
