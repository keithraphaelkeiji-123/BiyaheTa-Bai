// DRIFT CITY: the time of day (no graphics, tested in Node). A full day lasts 24 real minutes (one game hour
// per real minute) or the time can be held at a chosen moment. Gives the sun's direction and the colours and
// strengths of the sky, fog and light for any hour, blended smoothly between key moments of the day.
export const MODES = { cycle: null, morning: 8.5, noon: 12.5, sunset: 18.3, night: 22.5 };
export const START_HOUR = 16.5;
export const HOURS_PER_SECOND = 1 / 60;   // one game hour per real minute
export const SUNRISE = 6, SUNSET = 19;

/** advances the clock (hours, 0..24) by dt real seconds; fixed modes hold their hour */
export function advance(hour, dt, mode = 'cycle') {
  if (MODES[mode] != null) return MODES[mode];
  return (hour + dt * HOURS_PER_SECOND) % 24;
}

/** "16:30" */
export function clockText(hour) {
  const total = Math.floor(hour * 60 + 1e-6);   // (the tiny nudge stops 7.05 h showing as 07:02)
  const h = Math.floor(total / 60) % 24, m = total % 60;
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}

/**
 * The sun's direction (unit vector towards the sun): it rises in the east (+x), crosses high in the south
 * (-z side, so the long afternoon shadows fall to the north-east like before) and sets in the west (-x).
 * Below the horizon at night. The moon is opposite.
 */
export function sunDirection(hour) {
  const a = (hour - SUNRISE) / (SUNSET - SUNRISE) * Math.PI;   // 0 at sunrise, PI at sunset
  const x = Math.cos(a), y = Math.sin(a), z = 0.55;          // y < 0 at night (sun below the horizon)
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
}

// key moments: hour, sky top / middle / horizon, sun colour, sun strength, sky light, ground light, sky light
// strength, exposure
const KEYS = [
  { h: 0, top: '#050a18', mid: '#0b1630', hor: '#1a2540', sun: '#9fb4ff', sunI: 0.0, hemiS: '#33446e', hemiG: '#1a1a22', hemiI: 0.45, exp: 1.25 },
  { h: 5.2, top: '#08122a', mid: '#18284a', hor: '#3a3d58', sun: '#ffb27a', sunI: 0.0, hemiS: '#3a4a72', hemiG: '#22222a', hemiI: 0.5, exp: 1.2 },
  { h: 6.3, top: '#3a5a8c', mid: '#8b94b4', hor: '#f3a774', sun: '#ffb27a', sunI: 1.4, hemiS: '#8ea4cc', hemiG: '#6a5a50', hemiI: 1.0, exp: 1.12 },
  { h: 8.5, top: '#3d74c0', mid: '#8fb8e0', hor: '#e6dccb', sun: '#fff0d8', sunI: 2.8, hemiS: '#c4daf2', hemiG: '#968672', hemiI: 1.6, exp: 1.05 },
  { h: 12.5, top: '#2f6cc4', mid: '#86b6e6', hor: '#dfe6ea', sun: '#fff8ee', sunI: 3.3, hemiS: '#cfe2f6', hemiG: '#9a8a76', hemiI: 1.7, exp: 1.0 },
  { h: 16.5, top: '#3f6fb0', mid: '#86aed4', hor: '#f1cfa4', sun: '#ffe2b8', sunI: 3.1, hemiS: '#c4daf2', hemiG: '#9a8670', hemiI: 1.8, exp: 1.12 },
  { h: 18.3, top: '#34508a', mid: '#a08aa0', hor: '#ff9a52', sun: '#ff9a50', sunI: 2.2, hemiS: '#a6a4c4', hemiG: '#7a5a48', hemiI: 1.25, exp: 1.15 },
  { h: 19.3, top: '#1a2850', mid: '#4a4670', hor: '#c86a48', sun: '#ff7a40', sunI: 0.3, hemiS: '#5a5e86', hemiG: '#3a3038', hemiI: 0.7, exp: 1.2 },
  { h: 20.4, top: '#060c1e', mid: '#0e1a36', hor: '#232c48', sun: '#9fb4ff', sunI: 0.0, hemiS: '#33446e', hemiG: '#1a1a22', hemiI: 0.45, exp: 1.25 },
  { h: 24, top: '#050a18', mid: '#0b1630', hor: '#1a2540', sun: '#9fb4ff', sunI: 0.0, hemiS: '#33446e', hemiG: '#1a1a22', hemiI: 0.45, exp: 1.25 }
];
const hex = s => [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/**
 * Everything the sky and lights need at an hour. Colours are [r, g, b] 0..1.
 * day: 1 in full daylight, 0 at night; night: the opposite; golden: 1 around sunrise and sunset;
 * lamps: street lamps and windows on (0..1, fading in at dusk and out at dawn).
 */
export function skyAt(hour) {
  const h = ((hour % 24) + 24) % 24;
  let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].h <= h) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = (h - a.h) / (b.h - a.h);
  const s = t * t * (3 - 2 * t);
  const sunDir = sunDirection(h);
  const elev = sunDir[1];
  const day = clamp01((elev + 0.05) / 0.25);
  const night = 1 - clamp01((elev + 0.2) / 0.22);
  const golden = clamp01(1 - Math.abs(elev - 0.08) / 0.22) * (elev > -0.1 ? 1 : 0);
  const lamps = clamp01((0.12 - elev) / 0.14);
  return {
    hour: h, sunDir, day, night, golden, lamps,
    top: mix(hex(a.top), hex(b.top), s), mid: mix(hex(a.mid), hex(b.mid), s), horizon: mix(hex(a.hor), hex(b.hor), s),
    sunColor: mix(hex(a.sun), hex(b.sun), s), sunIntensity: a.sunI + (b.sunI - a.sunI) * s,
    hemiSky: mix(hex(a.hemiS), hex(b.hemiS), s), hemiGround: mix(hex(a.hemiG), hex(b.hemiG), s), hemiIntensity: a.hemiI + (b.hemiI - a.hemiI) * s,
    exposure: a.exp + (b.exp - a.exp) * s,
    // the moon lights the city softly at night (from the side opposite the sun)
    moonDir: [-sunDir[0], Math.max(0.35, -sunDir[1]), -sunDir[2] * 0.6]
  };
}
const clamp01 = v => Math.max(0, Math.min(1, v));
