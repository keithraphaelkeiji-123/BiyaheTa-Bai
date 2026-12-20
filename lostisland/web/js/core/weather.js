// LOST ISLAND: the weather (stage 5). Sunny, cloudy, rain and storms follow each other in spells of a few game hours.
// The weather is worked out from the island's seed and the game time, so it needs no saving and is the same for
// everyone at the same moment; changes blend over about an hour of game time (one real minute). No graphics here.
import { rng } from './noise.js';

// what each kind of weather looks like: cloud cover 0..1, rain 0..1, wind 0..1, storm (lightning) 0..1, darkening 0..1
export const KINDS = {
  sunny: { name: 'Sunny', cloud: 0.25, rain: 0, wind: 0.25, storm: 0, dark: 0 },
  cloudy: { name: 'Cloudy', cloud: 0.68, rain: 0, wind: 0.45, storm: 0, dark: 0.22 },
  rain: { name: 'Rain', cloud: 0.88, rain: 0.7, wind: 0.6, storm: 0, dark: 0.42 },
  storm: { name: 'Storm', cloud: 1, rain: 1, wind: 1, storm: 1, dark: 0.6 }
};
// what may follow what (a storm always clears through rain and clouds), with weights
const NEXT = {
  sunny: [['sunny', 3], ['cloudy', 3]],
  cloudy: [['sunny', 3], ['cloudy', 1], ['rain', 2], ['storm', 0.6]],
  rain: [['cloudy', 3], ['rain', 1], ['storm', 1]],
  storm: [['rain', 3], ['cloudy', 1]]
};
const SPELL = [3, 7];          // game hours a spell lasts
const BLEND = 1;               // game hours to change from one to the next

/** The list of weather spells from the start of the game: [{ kind, start, end }] in game hours. Same seed = same list. */
export function forecast(seed, hours) {
  const r = rng(seed * 4241 + 77), out = [];
  let t = 0, kind = 'sunny';
  // the first morning is always fine, so a new player can learn in the sun
  out.push({ kind, start: 0, end: 6 }); t = 6;
  while (t < hours) {
    const opts = NEXT[kind], total = opts.reduce((a, o) => a + o[1], 0);
    let pick = r() * total;
    for (const [k, w] of opts) { pick -= w; if (pick <= 0) { kind = k; break; } }
    const len = SPELL[0] + r() * (SPELL[1] - SPELL[0]) * (kind === 'storm' ? 0.5 : 1);
    out.push({ kind, start: t, end: t + len }); t += len;
  }
  return out;
}

/** The weather at `hours` of game time (since the game began): blended values plus the main kind. */
export function weatherAt(list, hours) {
  let i = list.findIndex(s => hours < s.end);
  if (i < 0) i = list.length - 1;
  const cur = list[i], prev = list[Math.max(0, i - 1)];
  const k = i > 0 ? Math.min(1, (hours - cur.start) / BLEND) : 1;
  const a = KINDS[prev.kind], b = KINDS[cur.kind], s = k * k * (3 - 2 * k);
  const mix = key => a[key] + (b[key] - a[key]) * s;
  return { kind: s > 0.5 ? cur.kind : prev.kind, name: KINDS[s > 0.5 ? cur.kind : prev.kind].name, cloud: mix('cloud'), rain: mix('rain'), wind: mix('wind'), storm: mix('storm'), dark: mix('dark') };
}
