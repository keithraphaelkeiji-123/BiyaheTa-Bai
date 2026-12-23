// DRIFT CITY: controls. Keyboard (W/S/A/D or arrows, Space handbrake, C camera, R reset, M map, Esc pause),
// on-screen touch buttons (phones and tablets, several fingers at once) and a game controller if one is
// plugged in (right trigger gas, left trigger brake, stick to steer, A/X handbrake, Y camera, Start pause).
// While a menu is open the keys belong to the menu (Space presses a button, arrows move a slider).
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

  let padPrev = {};
  const api = {
    touch, bindHold, bindTap,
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
    clear() { keys.clear(); for (const k in touch) touch[k] = false; }
  };
  return api;
}
