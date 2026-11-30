const { sin, cos, abs, PI } = Math;
const D = 0.6;
const w = t => (2 * PI * t) / D;

export default {
  name: 'run',
  duration: D,
  loop: true,
  bones: {
    Hips: { pos: t => [0, 0.25 * abs(cos(w(t))) - 0.05, 0], rot: t => [0, 8 * sin(w(t)), 0] },
    Torso: { rot: t => [12, -12 * sin(w(t)), 0] },
    Head: { rot: t => [-10, 8 * sin(w(t)), 0] },
    LeftArm: { rot: t => [-10 + 70 * sin(w(t)), 0, 6] },
    RightArm: { rot: t => [-10 - 70 * sin(w(t)), 0, -6] },
    LeftLeg: { rot: t => [-10 - 60 * sin(w(t)), 0, 0] },
    RightLeg: { rot: t => [-10 + 60 * sin(w(t)), 0, 0] },
  },
};
