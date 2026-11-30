const { sin, cos, abs, PI } = Math;
const D = 2.0; // two 1-second "bars"
const beat = t => (2 * PI * t * 2) / D; // 2 beats per loop

export default {
  name: 'dance',
  duration: D,
  loop: true,
  fps: 60,
  bones: {
    Hips: {
      pos: t => [0.25 * sin(beat(t) / 2), -0.25 * abs(sin(beat(t))), 0],
      rot: t => [0, 25 * sin(beat(t) / 2), 0],
    },
    Torso: { rot: t => [0, 0, 8 * sin(beat(t) / 2)] },
    Head: { rot: t => [8 * sin(beat(t) * 2), 0, -10 * sin(beat(t) / 2)] },
    LeftArm: { rot: t => [-20 + 20 * cos(beat(t)), 0, 95 + 45 * sin(beat(t))] },
    RightArm: { rot: t => [-20 - 20 * cos(beat(t)), 0, -95 + 45 * sin(beat(t))] },
    LeftLeg: { rot: t => [-15 * abs(sin(beat(t))), 0, 6 + 6 * sin(beat(t) / 2)] },
    RightLeg: { rot: t => [-15 * abs(sin(beat(t))), 0, -6 + 6 * sin(beat(t) / 2)] },
  },
};
