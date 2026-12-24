// DRIFT CITY: the first drive (no graphics, tested in Node). Four short steps, one thing at a time: gas, steering,
// the handbrake slide, and holding a drift until its points are banked. Each step is done when you really did it.
// Finishing pays a small reward; SKIP ends it. It never comes back once done or skipped (save.lesson).
export const REWARD = 1000;
export const STEPS = ['gas', 'steer', 'slide', 'bank'];
export const createLesson = () => ({ step: 0, turned: 0, yaw: null, slid: 0, best: 0, done: false });
/** car, the drift chain, points banked in this frame. Returns true when a step was just finished */
export function updateLesson(l, car, drift, banked, dt) {
  if (l.done) return false;
  const was = l.step, name = STEPS[l.step];
  if (name === 'gas' && car.speed > 11) l.step++;
  else if (name === 'steer') {
    if (l.yaw !== null && car.speed > 3) l.turned += Math.abs(Math.atan2(Math.sin(car.yaw - l.yaw), Math.cos(car.yaw - l.yaw)));
    l.yaw = car.yaw; if (l.turned > 1.2) l.step++;
  } else if (name === 'slide') { l.slid = car.handbrake && Math.abs(car.slip) > 0.2 && car.speed > 4 ? l.slid + dt : l.slid; if (l.slid > 0.25) l.step++; }
  else if (name === 'bank') { l.best = Math.max(l.best, drift.active ? drift.points : 0); if (banked >= 300) { l.step++; l.done = true; } }
  return l.step !== was;
}
/** what each step says, for touch or for keys; steering: 'slider' | 'buttons' | 'tilt' */
export function lessonText(step, touch, steering = 'slider', autoGas = false) {
  const turn = !touch ? 'Steer with A and D' : steering === 'tilt' ? 'Tilt your phone like a wheel' : steering === 'buttons' ? 'Steer with the arrows' : 'Slide your left thumb to steer';
  return [
    ['GO!', autoGas ? 'The car drives by itself. The other pedal brakes' : touch ? 'Hold the tall pedal on the right' : 'Hold W for gas'],
    ['TURN', `${turn}. Take a corner`],
    ['SLIDE', `Turn, and tap ${touch ? 'the (!) button' : 'SPACE'}: the back steps out`],
    ['HOLD IT', 'Keep the gas on and steer the other way. Then straighten up to bank 300 points']
  ][Math.min(step, 3)];
}
