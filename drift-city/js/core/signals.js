// DRIFT CITY: the traffic light timetable, shared by the lights you see and the cars that obey them.
// North-south green 9 s, amber 2.5 s, all red 1 s, then the same for east-west: a 25 second cycle.
import { N } from './city.js';
export const CYCLE = 25;
export function signalPhase(time) {
  const t = ((time % CYCLE) + CYCLE) % CYCLE;
  return t < 9 ? 0 : t < 11.5 ? 1 : t < 12.5 ? 2 : t < 21.5 ? 3 : t < 24 ? 4 : 5;
}
/** 'g', 'a' or 'r' for traffic driving along an axis ('z' = north-south, 'x' = east-west) */
export function signalFor(axis, time) {
  const p = signalPhase(time);
  return axis === 'z' ? (p === 0 ? 'g' : p === 1 ? 'a' : 'r') : (p === 3 ? 'g' : p === 4 ? 'a' : 'r');
}
/** only the inner crossings have lights; at the outer ones cars take turns */
export const hasSignal = (ix, iz) => ix > 0 && iz > 0 && ix < N && iz < N;
