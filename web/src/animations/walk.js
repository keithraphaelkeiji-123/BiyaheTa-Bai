const { sin, cos, abs, PI } = Math;
const D = 1.0;
const w = t => (2 * PI * t) / D;
const SWING = 35;

export default {
  name: 'walk',
  duration: D,
  loop: true,
  bones: {
    Hips: { pos: t => [0, 0.1 * abs(cos(w(t))) - 0.05, 0], rot: t => [0, 6 * sin(w(t)), 0] },
    Torso: { rot: t => [-3, -9 * sin(w(t)), 0] },
    Head: { rot: t => [2, 6 * sin(w(t)), 0] },
    LeftArm: { rot: t => [SWING * sin(w(t)), 0, 4] },
    RightArm: { rot: t => [-SWING * sin(w(t)), 0, -4] },
    LeftLeg: { rot: t => [-SWING * sin(w(t)), 0, 0] },
    RightLeg: { rot: t => [SWING * sin(w(t)), 0, 0] },
  },
};
