// DRIFT CITY: steering by thumb or by tilting the phone (no page code, tested in Node). Both give -1 (full right) to
// 1 (full left), gentle near the middle and full at the end, so small corrections in a drift are possible.
const soft = (v, power) => Math.sign(v) * Math.min(1, Math.abs(v)) ** power;
/** dx: how far the thumb is to the right of where it touched down; reach: the distance for full lock (pixels) */
export const sliderSteer = (dx, reach) => -soft(dx / reach, 1.35) || 0;
const RAD = Math.PI / 180;
/**
 * beta, gamma: the device's own tilt in degrees; angle: how the screen is turned (90 or 270 = a phone held sideways,
 * 0 or 180 = a tablet whose normal way is sideways). Works from which side points down, not from the raw angle: held
 * upright, the raw angle jumps by half a turn.
 */
export function tiltSteer(beta, gamma, angle, full = 26, dead = 1.5) {
  const a = ((angle % 360) + 360) % 360, side = a % 180 === 90 ? Math.sin(beta * RAD) : Math.cos(beta * RAD) * Math.sin(gamma * RAD);
  const right = Math.asin(side) / RAD * (a >= 180 ? -1 : 1), v = Math.abs(right) < dead ? 0 : right - Math.sign(right) * dead;
  return -soft(v / (full - dead), 1.2) || 0;
}
