// DRIFT CITY: controls. Keyboard (W/S/A/D or arrows, Space handbrake, C camera, R reset, M map, Esc pause),
// on-screen touch buttons (phones and tablets, several fingers at once) and a game controller if one is
// plugged in (right trigger gas, left trigger brake, stick to steer, A/X handbrake, Y camera, Start pause).
// While a menu is open the keys belong to the menu (Space presses a button, arrows move a slider).
import { sliderSteer, tiltSteer } from './touch-steer.js';
export function createInput(onAction, driving = () => true) {
  const keys = new Set();
  const touch = { left: false, right: false, gas: false, brake: false, hand: false, nitro: false };
  const KEYMAP = { KeyW: 'gas', ArrowUp: 'gas', KeyS: 'brake', ArrowDown: 'brake', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'hand', ShiftLeft: 'nitro', ShiftRight: 'nitro' };
  const ACTIONS = { KeyC: 'camera', KeyV: 'camera', KeyR: 'reset', Escape: 'pause', KeyP: 'pause', KeyM: 'map', KeyE: 'use', KeyN: 'song', Enter: 'use' };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;    // browser shortcuts such as Ctrl+R
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') && e.code !== 'Escape') return;
    if (KEYMAP[e.code] && driving()) { keys.add(KEYMAP[e.code]); e.preventDefault(); }
    if (e.code === 'Enter' && e.target && e.target.tagName === 'BUTTON') return;   // Enter on a button presses it
    if (ACTIONS[e.code] && !e.repeat) { onAction(ACTIONS[e.code]); e.preventDefault(); }
  });
  addEventListener('keyup', e => { if (KEYMAP[e.code]) keys.delete(KEYMAP[e.code]); });
  addEventListener('blur', () => { keys.clear(); for (const k in touch) touch[k] = false; });

  /** wires a touch button: held while a finger is on it */
  function bindHold(el, name) {
    const on = e => { e.preventDefault(); touch[name] = true; el.classList.add('down'); try { el.setPointerCapture(e.pointerId); } catch (err) { /* ok */ } };
    const off = e => { e.preventDefault(); touch[name] = false; el.classList.remove('down'); };
    el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('lostpointercapture', off);
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  function bindTap(el, action) { el.addEventListener('pointerdown', e => { e.preventDefault(); onAction(action); }); }

  // ---- smooth steering on phones: a thumb slider (touch down anywhere in the area, then slide) or tilting ----
  let smooth = 0, tilt = null, tiltTry = 0;
  const reach = () => Math.max(44, Math.min(95, innerWidth * 0.085));
  function bindSlider(area, knob) {
    let id = null, x0 = 0;
    const move = e => { if (e.pointerId !== id) return; const dx = e.clientX - x0, r = reach(); smooth = sliderSteer(dx, r); knob.style.transform = `translate(calc(-50% + ${Math.max(-r, Math.min(r, dx))}px), -50%)`; };
    const off = e => { if (e.pointerId !== id) return; id = null; smooth = 0; area.classList.remove('down'); knob.style.transform = ''; area.style.removeProperty('--x'); };
    area.addEventListener('pointerdown', e => { e.preventDefault(); if (id !== null) return; id = e.pointerId; x0 = e.clientX; smooth = 0; area.classList.add('down'); area.style.setProperty('--x', e.clientX - area.getBoundingClientRect().left + 'px'); try { area.setPointerCapture(id); } catch (err) { /* ok */ } });
    area.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) area.addEventListener(n, off); area.addEventListener('contextmenu', e => e.preventDefault());
  }
  const onTilt = e => { if (e.beta !== null) tilt = tiltSteer(e.beta, e.gamma || 0, screen.orientation ? screen.orientation.angle : window.orientation ?? 90); };
  /** starts or stops tilt steering. Resolves false if this phone or page does not allow it (iPhones ask first) */
  async function useTilt(on) {
    const me = ++tiltTry; removeEventListener('deviceorientation', onTilt); tilt = null; if (!on) return true;
    if (typeof DeviceOrientationEvent === 'undefined') return false;
    try { if (DeviceOrientationEvent.requestPermission && await DeviceOrientationEvent.requestPermission() !== 'granted') return false; } catch (e) { return false; }
    if (me !== tiltTry) return true;   // changed again meanwhile
    addEventListener('deviceorientation', onTilt);
    for (let i = 0; i < 20 && tilt === null; i++) { await new Promise(r => setTimeout(r, 100)); if (me !== tiltTry) return true; }
    return tilt !== null;
  }

  let padPrev = {};
  const api = {
    touch, bindHold, bindTap, bindSlider, useTilt, autoGas: false,
    /** controller buttons that do something once (pause, camera ...): every frame, also in menus */
    poll() {
      for (const p of navigator.getGamepads ? navigator.getGamepads() : []) {
        if (!p || !p.connected) continue;
        const now = {}; for (const [a, b] of [['camera', 3], ['pause', 9], ['reset', 8], ['use', 1]]) now[a] = !!(p.buttons[b] && p.buttons[b].pressed);
        const before = padPrev; padPrev = now;
        for (const a in now) if (now[a] && !before[a]) onAction(a);
        break;
      }
    },
    /** the driving input for this frame */
    read() {
      let throttle = (keys.has('gas') || touch.gas) ? 1 : 0;
      let brake = (keys.has('brake') || touch.brake) ? 1 : 0;
      let steer = ((keys.has('left') || touch.left) ? 1 : 0) - ((keys.has('right') || touch.right) ? 1 : 0);
      if (!steer) steer = smooth || tilt || 0;
      if (api.autoGas && !brake) throttle = 1;
      let handbrake = keys.has('hand') || touch.hand;
      let nitro = keys.has('nitro') || touch.nitro;
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const p of pads) {
        if (!p || !p.connected) continue;
        const ax = p.axes[0] || 0;
        if (Math.abs(ax) > 0.12) steer = -Math.sign(ax) * (Math.abs(ax) - 0.12) / 0.88;
        const rt = p.buttons[7] ? p.buttons[7].value : 0, lt = p.buttons[6] ? p.buttons[6].value : 0;
        throttle = Math.max(throttle, rt); brake = Math.max(brake, lt);
        if ((p.buttons[0] && p.buttons[0].pressed) || (p.buttons[2] && p.buttons[2].pressed)) handbrake = true;
        if (p.buttons[5] && p.buttons[5].pressed) nitro = true;
        break;
      }
      return { throttle, brake, steer, handbrake, nitro };
    },
    clear() { smooth = 0; keys.clear(); for (const k in touch) touch[k] = false; }
  };
  return api;
}
