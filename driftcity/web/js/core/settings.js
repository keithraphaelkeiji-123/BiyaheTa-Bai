// DRIFT CITY: settings, kept in the browser (localStorage). Bad or missing values fall back to defaults.
import { WEATHER_MODES } from './weather.js';
export const DEFAULTS = { quality: 'auto', effects: true, sound: true, music: true, musicVolume: 0.5, volume: 0.8, view: 'chase', assist: true, time: 'night', minimap: true, scale: 1, fps: 0, showFps: false, weather: 'auto', traffic: true, shadows: 'auto', distance: 'normal', shake: true, damage: 'full', steering: 'slider', autoGas: false, vibrate: true };
export const QUALITY_NAMES = ['Low', 'Medium', 'High', 'Ultra'];
const KEY = 'driftcity.settings';

export function cleanSettings(s) {
  const o = { ...DEFAULTS };
  if (!s || typeof s !== 'object') return o;
  if (['auto', 0, 1, 2, 3].includes(s.quality)) o.quality = s.quality;
  for (const k of ['effects', 'sound', 'music', 'assist', 'minimap', 'showFps', 'traffic', 'shake', 'autoGas', 'vibrate']) if (typeof s[k] === 'boolean') o[k] = s[k];
  if (typeof s.scale === 'number' && s.scale >= 0.5 && s.scale <= 1) o.scale = s.scale;
  if ([0, 30, 60].includes(s.fps)) o.fps = s.fps;
  if (['cycle', 'morning', 'noon', 'sunset', 'night'].includes(s.time)) o.time = s.time;
  if (WEATHER_MODES.includes(s.weather)) o.weather = s.weather;
  else if (s.rain === false) o.weather = 'clear';   // the Rain switch of versions 0.4 and 0.5
  if (typeof s.musicVolume === 'number' && s.musicVolume >= 0 && s.musicVolume <= 1) o.musicVolume = s.musicVolume;
  if (typeof s.volume === 'number' && s.volume >= 0 && s.volume <= 1) o.volume = s.volume;
  if (['auto', 'off', 'low', 'high'].includes(s.shadows)) o.shadows = s.shadows;
  if (['slider', 'buttons', 'tilt'].includes(s.steering)) o.steering = s.steering;
  if (['full', 'looks', 'off'].includes(s.damage)) o.damage = s.damage;
  if (['near', 'normal', 'far'].includes(s.distance)) o.distance = s.distance;
  if (['chase', 'cockpit'].includes(s.view)) o.view = s.view;
  return o;
}
export function loadSettings(storage = globalThis.localStorage) {
  try { return cleanSettings(JSON.parse(storage.getItem(KEY))); } catch (e) { return cleanSettings(null); }
}
export function saveSettings(s, storage = globalThis.localStorage) {
  try { storage.setItem(KEY, JSON.stringify(cleanSettings(s))); } catch (e) { /* private mode: not saved */ }
}
/** picks a graphics level for this device: phones and tablets always Low (sharp and smooth beats extra effects on a
 * small screen; Medium can be chosen by hand), computers medium or high */
export function pickQuality(env = {}) {
  const coarse = env.coarse ?? (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches);
  const cores = env.cores ?? (typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4);
  if (coarse) return 0;
  return cores >= 4 ? 2 : 1;
}
