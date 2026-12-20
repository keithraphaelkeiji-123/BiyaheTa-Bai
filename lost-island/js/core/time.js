// LOST ISLAND: the clock (stage 5). One island day lasts 24 real minutes: one game hour per real minute.
// The sun rises at 6:00 and sets at 18:00; the moon crosses the sky at night. No graphics here (tested in Node).

export const MINUTES_PER_DAY = 24;                // real minutes for a whole day
export const HOURS_PER_SECOND = 24 / (MINUTES_PER_DAY * 60);
export const START_HOUR = 8;                      // a new game starts in the morning

/** Moves the clock on by dt real seconds. Returns { hour, day } (hour 0..24). */
export function advanceClock(hour, day, dt) {
  let h = hour + dt * HOURS_PER_SECOND, d = day;
  while (h >= 24) { h -= 24; d++; }
  return { hour: h, day: d };
}

/** Where the sun and moon are, and how bright it is, at this hour (0..24). */
export function skyAt(hour) {
  const a = (hour - 6) / 12 * Math.PI;              // 0 at sunrise, PI at sunset
  const sunElev = Math.sin(a) * 1.12;              // highest (about 64°) at noon, below the horizon at night
  const moonElev = -Math.sin(a) * 0.95;
  // the sun rises in the east (+x) and sets in the west, passing south of the zenith
  const sunAz = Math.PI / 2 - a + 0.0, moonAz = sunAz + Math.PI;
  const day = smooth(-0.12, 0.22, sunElev);          // 0 at night, 1 in daylight
  const golden = smooth(0.55, 0.0, Math.abs(sunElev - 0.05)) * smooth(-0.2, 0.02, sunElev);   // sunrise and sunset glow
  return { sunElev, sunAz, moonElev, moonAz, day, golden, night: 1 - day };
}

export function phaseName(hour) {
  if (hour >= 5 && hour < 7) return 'Dawn';
  if (hour >= 7 && hour < 11) return 'Morning';
  if (hour >= 11 && hour < 14) return 'Midday';
  if (hour >= 14 && hour < 17) return 'Afternoon';
  if (hour >= 17 && hour < 19.5) return 'Evening';
  return 'Night';
}
export const clockText = hour => { const h = Math.floor(hour), m = Math.floor((hour - h) * 60); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); };
/** true while it is dark enough for the blue lights, fireflies and night sounds */
export const isNight = hour => hour >= 19.3 || hour < 5.2;

function smooth(a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
