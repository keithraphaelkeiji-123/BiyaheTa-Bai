// DRIFT CITY: the weather (no graphics, tested in Node): clear, rain, storm and fog, blending slowly from one to
// the next. The road gets wet while it rains and dries afterwards; a wet road grips 15 % less.
export const KINDS = {
  clear: { rain: 0, cloud: 0, fog: 0 },
  rain: { rain: 0.6, cloud: 0.7, fog: 0.12 },
  storm: { rain: 1, cloud: 1, fog: 0.25 },
  fog: { rain: 0, cloud: 0.6, fog: 1 }
};
export const WEATHER_NAMES = { clear: 'Clear', rain: 'Rain', storm: 'Storm', fog: 'Fog' };
export const WEATHER_MODES = ['auto', ...Object.keys(KINDS)];
export const WET_LOSS = 0.15;
// what may follow what in changing weather
const NEXT = { clear: ['rain', 'rain', 'fog'], rain: ['storm', 'clear', 'clear'], storm: ['rain', 'clear'], fog: ['clear', 'rain'] };

export function createWeather(mode = 'auto', rand = Math.random) {
  const kind = mode === 'auto' ? 'rain' : mode, k = KINDS[kind];
  return { mode, kind, rain: k.rain, cloud: k.cloud, fog: k.fog, wet: k.rain > 0 ? 1 : 0, left: 150 + rand() * 90, flash: 0, bolt: 6 + rand() * 6, thunder: -1 };
}
/** a chosen weather changes at once (Settings); 'auto' carries on from what there is now */
export function setWeather(w, mode, rand = Math.random) {
  w.mode = mode;
  if (mode === 'auto') { w.left = 100 + rand() * 80; return; }
  w.kind = mode; const k = KINDS[mode]; Object.assign(w, { rain: k.rain, cloud: k.cloud, fog: k.fog, wet: k.rain > 0 ? 1 : 0, flash: 0, thunder: -1 });
}
/** advances the weather; returns 'changed', 'lightning', 'thunder' or null */
export function updateWeather(w, dt, rand = Math.random) {
  let what = null;
  if (w.mode === 'auto') {
    w.left -= dt;
    if (w.left <= 0) { const n = NEXT[w.kind]; w.kind = n[Math.floor(rand() * n.length)]; w.left = 130 + rand() * 130; what = 'changed'; }
  }
  const k = KINDS[w.kind], a = Math.min(1, dt / 14);
  for (const p of ['rain', 'cloud', 'fog']) w[p] += (k[p] - w[p]) * a;
  if (w.rain < 0.01 && !k.rain) w.rain = 0;
  // wet in about 25 s of rain, dry again in about two minutes
  w.wet = w.rain > 0.08 ? Math.min(1, w.wet + dt / 25 * (0.4 + w.rain)) : Math.max(0, w.wet - dt / 110);
  w.flash = Math.max(0, w.flash - dt * 3.2);
  if (w.kind === 'storm' && w.rain > 0.7) {
    w.bolt -= dt;
    if (w.bolt <= 0) { w.bolt = 7 + rand() * 12; w.flash = 1; w.thunder = 0.6 + rand() * 2.2; what = 'lightning'; }
  }
  if (w.thunder >= 0) { w.thunder -= dt; if (w.thunder < 0) what = 'thunder'; }
  return what;
}
export const wetGrip = w => 1 - WET_LOSS * w.wet;

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/** the sky under this weather: clouds dim the sun and hide the stars, fog melts the sky into the horizon */
export function weatherSky(s, w) {
  const grey = c => { const l = (c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15); return [l * 0.97, l, l * 1.05]; };
  const cl = w.cloud * s.day * 0.75, f = w.fog * 0.85;
  let hor = mix(s.horizon, grey(s.horizon), cl); hor = mix(hor, hor.map(v => v * 0.75), w.cloud * 0.35);
  let top = mix(mix(s.top, grey(s.top), cl), hor, f), mid = mix(mix(s.mid, grey(s.mid), cl), hor, f);
  if (w.flash > 0) { const fl = w.flash * 0.55; top = mix(top, [0.62, 0.6, 0.85], fl); mid = mix(mid, [0.7, 0.68, 0.9], fl); }
  return { ...s, top, mid, horizon: hor, stars: s.night * (1 - w.cloud) * (1 - w.fog), sunIntensity: s.sunIntensity * (1 - 0.75 * Math.max(w.cloud, w.fog * 0.8)), hemiIntensity: s.hemiIntensity * (1 + 0.1 * w.cloud) + w.flash * 2.2, fog: w.fog, cloud: w.cloud, golden: s.golden * (1 - w.cloud) };
}
