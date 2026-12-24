// DRIFT CITY: three goals a day (no graphics, tested in Node). The date picks them, so everyone has the same three.
// Each pays when reached; doing all three pays a bonus that grows with every day in a row.
import { rng } from './rng.js';
/** add: true = counts up, false = the best single value counts */
export const GOALS = [
  { id: 'points', add: true, group: 'drift', at: [15000, 25000, 40000], text: n => `Bank ${n} drift points in total` },
  { id: 'chain', add: false, group: 'drift', at: [3000, 5000, 8000], text: n => `Bank one drift worth ${n} points` },
  { id: 'zone', add: true, group: 'street', at: [2, 3, 4], text: n => `Earn a star in drift zones ${n} times` },
  { id: 'cam', add: true, group: 'street', at: [2, 3, 5], text: n => `Earn a star at speed cameras ${n} times` },
  { id: 'near', add: true, group: 'drive', at: [5, 8, 12], text: n => `Pass ${n} cars with a near miss`, traffic: true },
  { id: 'km', add: true, group: 'drive', at: [5, 8, 12], text: n => `Drive ${n} km` },
  { id: 'speed', add: false, group: 'drive', at: [130, 145, 155], text: n => `Reach ${n} km/h` },
  { id: 'star', add: true, group: 'mission', at: [1, 2, 3], text: n => `Finish ${n} mission${n === '1' ? '' : 's'} with a star` }
];
const byId = Object.fromEntries(GOALS.map(q => [q.id, q]));
export const GOAL_PAY = 1500, ALL_PAY = 3000, STREAK_PAY = 500, MAX_STREAK = 7;
export const allPay = streak => ALL_PAY + STREAK_PAY * Math.min(MAX_STREAK, Math.max(1, streak)) - STREAK_PAY;
const pad = n => String(n).padStart(2, '0');
/** the player's own date, as 2026-12-24 */
export const dayOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const before = day => { const [y, m, d] = day.split('-').map(Number); return dayOf(new Date(y, m - 1, d - 1, 12)); };
/** the three goals of a day: always from three different groups */
export function goalsFor(day) {
  const rand = rng(Number(day.replace(/-/g, '')) || 1); for (let k = 0; k < 5; k++) rand();
  const left = GOALS.slice(), out = [];
  while (out.length < 3) { const q = left.splice(Math.floor(rand() * left.length), 1)[0]; if (out.some(o => byId[o.id].group === q.group)) continue; out.push({ id: q.id, target: q.at[Math.floor(rand() * q.at.length)] }); }
  return out;
}
export const goalText = q => byId[q.id].text(q.target.toLocaleString('en-US'));
/** starts a new day when the date has changed. streak: days in a row on which all three were done */
export function openDay(save, day) {
  const d = save.daily; if (d.day === day) return false;
  const kept = d.last === day || d.last === before(day);
  save.daily = { day, n: [0, 0, 0], streak: kept ? d.streak : 0, last: d.last }; return true;
}
export const goalDone = (save, k) => save.daily.n[k] >= goalsFor(save.daily.day)[k].target;
/** something happened: 'near', 1 or 'speed', 142 ... Returns the goals that were just reached: [{ goal, coins, all, bonus, streak }] */
export function progressDay(save, id, value) {
  const d = save.daily; if (!d.day || !(value > 0)) return [];
  const goals = d.goals || goalsFor(d.day), out = [];
  if (!d.goals) Object.defineProperty(d, 'goals', { value: goals, enumerable: false });
  goals.forEach((q, k) => {
    if (q.id !== id || d.n[k] >= q.target) return;
    d.n[k] = Math.min(q.target, byId[id].add ? d.n[k] + value : Math.max(d.n[k], value));
    if (d.n[k] < q.target) return;
    let coins = GOAL_PAY, bonus = 0; const all = goals.every((p, j) => d.n[j] >= p.target);
    if (all && d.last !== d.day) { d.streak = d.last === before(d.day) ? d.streak + 1 : 1; d.last = d.day; bonus = allPay(d.streak); }
    save.money += coins + bonus; save.earned += coins + bonus; out.push({ goal: q, coins, all, bonus, streak: d.streak });
  });
  return out;
}
export function cleanDaily(s) {
  const o = { day: '', n: [0, 0, 0], streak: 0, last: '' }, ok = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v);
  if (!s || typeof s !== 'object' || !ok(s.day)) return o;
  o.day = s.day; if (Array.isArray(s.n)) o.n = [0, 1, 2].map(k => Number.isFinite(s.n[k]) && s.n[k] >= 0 ? s.n[k] : 0);
  if (ok(s.last)) { o.last = s.last; o.streak = Number.isInteger(s.streak) && s.streak > 0 ? s.streak : 1; } return o;
}
