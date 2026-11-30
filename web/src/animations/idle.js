const { sin, PI } = Math;
const D = 3;
const w = t => (2 * PI * t) / D; // one full breath per loop

export default {
  name: 'idle',
  duration: D,
  loop: true,
  bones: {
    Hips: { pos: t => [0, -0.03 + 0.03 * sin(w(t)), 0] },
    Torso: { rot: t => [1.5 * sin(w(t)), 0, 0] },
    Head: { rot: t => [-2 * sin(w(t)), 4 * sin(w(t) / 1), 0] },
    LeftArm: { rot: t => [2 * sin(w(t)), 0, 4 + 2 * sin(w(t))] },
    RightArm: { rot: t => [2 * sin(w(t)), 0, -4 - 2 * sin(w(t))] },
  },
};
