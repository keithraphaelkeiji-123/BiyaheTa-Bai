// DRIFT CITY: your career (no graphics, tested in Node). Every mission pays up to three stars (bronze 1, silver 2,
// gold 3). Stars raise your rank, and each new rank pays a bonus. The top rank opens the congratulations screen.
import { EVENTS } from './events.js';
export const RANKS = [
  { name: 'Rookie', stars: 0, bonus: 0 }, { name: 'Street Racer', stars: 4, bonus: 3000 }, { name: 'Drifter', stars: 9, bonus: 7000 },
  { name: 'Pro', stars: 15, bonus: 15000 }, { name: 'Legendary Driver', stars: 22, bonus: 50000 }
];
export const MAX_STARS = EVENTS.length * 3;
export const starsOf = (save, id) => { const e = save.events[id]; return e && e.medal >= 0 ? 3 - e.medal : 0; };
export const totalStars = save => EVENTS.reduce((n, ev) => n + starsOf(save, ev.id), 0);
export function rankAt(stars) { let r = 0; while (r < RANKS.length - 1 && stars >= RANKS[r + 1].stars) r++; return r; }
/** pays the bonus of every rank reached since last time. Returns { rank, bonus, legend } or null */
export function checkRank(save) {
  const now = rankAt(totalStars(save)), was = save.rank || 0;
  if (now <= was) return null;
  let bonus = 0; for (let r = was + 1; r <= now; r++) bonus += RANKS[r].bonus;
  save.rank = now; save.money += bonus; save.earned += bonus;
  return { rank: RANKS[now], bonus, legend: now === RANKS.length - 1 };
}
