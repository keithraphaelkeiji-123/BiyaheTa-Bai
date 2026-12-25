// Timing helpers for lively acting, shared by every new short (written Dec 25 2026).
// Idea: a change never lands on all body parts at once and never stops dead. Eyes lead, the head follows, the arms come
// last, and each part swings a little past its goal before it rests. All pure functions of the time in seconds.

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => { const k = clamp01(x); return k * k * (3 - 2 * k); };

/** 0 -> 1 from t0 over dur, then a small swing past 1 that dies out in about half a second. over = size of the swing. */
export const settle = (t: number, t0: number, dur = 0.16, over = 0.12) => {
  const u = t - t0;
  if (u <= 0) return 0;
  if (u < dur) return smooth(u / dur);
  const v = u - dur;
  return v > 0.6 ? 1 : 1 + over * Math.sin(v * 18) * Math.exp(-v * 7.5);
};

/** Delays after a trigger, in seconds: use them so that a reaction reads eyes -> head -> face -> body. */
export const BEAT = { eyes: 0, head: 0.07, blink: 0.47, face: 0.53, arms: 0.6, after: 1.6 } as const;

/** One reaction to something at t0. eyes/head/arms go 0 -> 1, hop is the startled jump (0 outside of it), lid is the blink that
 *  hides the change of expression, face is true once the new expression shows. quick = no pause before the big face. */
export const react = (t: number, t0: number, quick = false) => {
  const cut = quick ? BEAT.face - 0.1 : 0, u = t - t0;
  const face = BEAT.face - cut, arms = BEAT.arms - cut, blink = BEAT.blink - cut;
  const h = u - face;
  return {
    eyes: settle(u, BEAT.eyes, 0.08, 0.05), head: settle(u, BEAT.head), arms: settle(u, arms, 0.16, 0.18),
    face: u >= face, after: u >= BEAT.after - cut,
    lid: u >= blink && u < face ? 1 : 0,
    hop: h <= 0 || h > 0.4 ? 0 : h < 0.07 ? h / 0.07 : Math.cos((h - 0.07) * 14) * Math.exp(-(h - 0.07) * 9),
  };
};

/** Breathing and weight shift for somebody who just stands there: tilt in degrees, lift in design units. */
export const alive = (t: number, seed = 0) => ({
  tilt: 0.9 * Math.sin(t * 1.3 + seed * 2.1) + 0.4 * Math.sin(t * 2.9 + seed),
  lift: 2.2 * Math.sin(t * 2.2 + seed * 1.7),
});

/** Camera distance (m) at which a head of headW metres takes `share` of the picture's width. Portrait 9:16, vertical fov.
 *  Shares: about .11 establishing, .22 two people, .29 talk and gestures, .40 reaction, .54 a face for one short beat. */
export const distFor = (share: number, fov: number, headW = 0.51) => headW / (share * 1.125 * Math.tan((fov * Math.PI) / 360));
