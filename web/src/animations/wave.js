const { sin, PI, min } = Math;
const D = 2.4;
// raise the arm during the first 0.3s, wave, lower it in the last 0.3s
const up = t => min(1, t / 0.3, (D - t) / 0.3);

export default {
  name: 'wave',
  duration: D,
  loop: true,
  fps: 60,
  bones: {
    RightArm: { rot: t => [0, 0, up(t) * (-165 + 15 * sin(2 * PI * 2.5 * t))] },
    LeftArm: { rot: () => [0, 0, 4] },
    Head: { rot: t => [-4 * up(t), -10 * up(t), 6 * up(t)] },
    Torso: { rot: t => [0, 0, 3 * up(t)] },
  },
};
