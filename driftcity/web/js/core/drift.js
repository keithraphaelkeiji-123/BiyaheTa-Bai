// DRIFT CITY: drift scoring (no graphics, tested in Node).
// - While the car slides sideways (more than 12 degrees, faster than 20 km/h) it earns points: more for a
//   bigger angle and more speed.
// - Keep drifting from one slide into the next (less than 1.5 s straight between them) and the chain grows:
//   every 3 seconds of drifting raises the multiplier (x2, x3 ... up to x5).
// - When the chain ends cleanly, its points are banked: added to your score, and 1 coin per 10 points.
// - Hitting something during a chain loses that chain ("CRASHED").
// - The Drift Challenge: bank one chain worth the target; the reward is paid and the next target is higher.
export const MIN_ANGLE = 12 / 57.3, MIN_SPEED = 20 / 3.6, GRACE = 1.5, MULT_EVERY = 3, MAX_MULT = 5, CRASH = 4;
export const COINS_PER_POINT = 0.1;

export function challengeAt(level) {
  // 25 000, 40 000, 60 000, ... and the reward grows with it
  const target = Math.round((25000 + level * 15000 + level * level * 2500) / 500) * 500;
  return { level, target, reward: Math.round(target * 0.2 / 100) * 100 };
}

export function createDrift() {
  return { active: false, points: 0, chainTime: 0, quiet: 0, mult: 1, angle: 0, last: null };
}

/**
 * Advances scoring by dt seconds for car c. Returns an event when something happens:
 * { type: 'start' } | { type: 'banked', points, coins } | { type: 'crashed', points } | null
 */
export function updateDrift(d, c, dt) {
  d.last = null;
  const ang = Math.abs(c.slip), fwd = c.forward > 2;
  const sliding = fwd && ang > MIN_ANGLE && c.speed > MIN_SPEED && (c.surface ?? 1) === 1;
  d.angle = sliding ? ang : 0;
  if (d.active && c.impact > CRASH) {
    const lost = Math.round(d.points);
    Object.assign(d, { active: false, points: 0, chainTime: 0, quiet: 0, mult: 1 });
    return (d.last = { type: 'crashed', points: lost });
  }
  if (sliding) {
    let ev = null;
    if (!d.active) { d.active = true; d.points = 0; d.chainTime = 0; d.mult = 1; ev = { type: 'start' }; }
    d.quiet = 0;
    d.chainTime += dt;
    d.mult = Math.min(MAX_MULT, 1 + Math.floor(d.chainTime / MULT_EVERY));
    // points per second: angle in degrees x speed in km/h / 6 (a 30 degree slide at 60 km/h is 300 a second)
    d.points += (ang * 57.3) * (c.speed * 3.6) / 6 * dt * d.mult;
    return (d.last = ev);
  }
  if (d.active) {
    d.quiet += dt;
    if (d.quiet > GRACE) {
      const points = Math.round(d.points), coins = Math.floor(points * COINS_PER_POINT);
      Object.assign(d, { active: false, points: 0, chainTime: 0, quiet: 0, mult: 1 });
      return (d.last = { type: 'banked', points, coins });
    }
  }
  return null;
}
