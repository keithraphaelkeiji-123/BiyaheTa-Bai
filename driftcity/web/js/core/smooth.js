// DRIFT CITY: keeps the game smooth on slow devices (no graphics, tested in Node). When two seconds run below 42
// frames a second it draws fewer pixels, one step at a time, down to `floor`. After each step it checks whether that
// helped. If fewer pixels do not make the game faster (something else holds it back, such as battery saver), the sharp
// picture comes back for good: a blurry game that is still slow is the worst of both.
const SLOW = 42, STEP = 0.85, HELPS = 1.06;
export function createSmooth(floor = 0.55) {
  let scale = 1, t = 0, n = 0, start = 0, steps = 0, was = false, done = false;
  return {
    get scale() { return scale; },
    /** raw: seconds this frame took; on: driving, on Auto graphics, no 30 FPS limit. True when the scale changed */
    feed(raw, on) {
      if (!on || !was || done) { t = n = 0; was = on; return false; }
      t += Math.min(raw, 0.5); n++;       // (one long hiccup does not count as slow; hiccup after hiccup does)
      if (t < 2) return false;
      const fps = n / t; t = n = 0;
      if (fps >= SLOW) return false;
      if (!steps) start = fps;
      // two steps down draw about half the pixels: that must show, or pixels were not the problem
      if (steps >= 2 && fps < start * HELPS) { done = true; scale = 1; return true; }
      if (scale <= floor) return false;
      steps++; scale = Math.max(floor, scale * STEP); return true;
    }
  };
}
