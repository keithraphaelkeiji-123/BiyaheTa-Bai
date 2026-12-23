// DRIFT CITY: keeps the game smooth on slow devices (no graphics, tested in Node). Two seconds in a row below 42
// frames a second: draw fewer pixels, down to 55 %. If the rate sits at 30 and fewer pixels do not help, the
// device itself is holding it there (battery saver on a phone): then the sharp picture comes back for good.
const SLOW = 42, STEP = 0.87, FLOOR = 0.55;
export function createSmooth() {
  let scale = 1, t = 0, n = 0, before = 0, was = false, capped = false;
  const at30 = f => f > 28 && f < 32.5;
  return {
    get scale() { return scale; },
    /** raw: seconds this frame took; on: driving, on Auto graphics, no 30 FPS limit. True when the scale changed */
    feed(raw, on) {
      if (!on || !was || capped) { t = n = 0; was = on; return false; }
      t += Math.min(raw, 0.5); n++;       // (one long hiccup does not count as slow; hiccup after hiccup does)
      if (t < 2) return false;
      const fps = n / t; t = n = 0;
      if (fps >= SLOW) { before = 0; return false; }
      if (before && at30(before) && at30(fps)) { capped = true; scale = 1; return true; }
      before = fps;
      if (scale <= FLOOR) return false;
      scale = Math.max(FLOOR, scale * STEP); return true;
    }
  };
}
